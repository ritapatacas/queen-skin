// Vercel edge function: asks Gemini how a new product should be used and where it fits in
// the routines. The page sends only the positions its own rules allow (src/data/placement.ts)
// and checks the answer against them again, so the model cannot create a clash.
import { json, passwordOk } from "./_auth.js";

export const config = { runtime: "edge" };

// Tried in turn until one answers: Gemini is often overloaded (503) for one model or a moment.
const MODELS = ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.6-flash"];
// Edge functions must start answering within 25 s.
const TOTAL_MS = 22_000;
const ATTEMPT_MS = 9_000;
/** Not worth starting another attempt with less time than this. */
const MIN_ATTEMPT_MS = 2_500;
const PAUSE_MS = 400;
const MAX_ATTEMPTS = 6;
const MAX_BODY = 40_000;

const str = { type: "STRING" };
const list = (values: string[]) => ({ type: "STRING", enum: values });

type Body = {
  product: { brand: string; name: string; inci: string; actives: string[]; about?: string };
  skin: string;
  categories: string[];
  zones: string[];
  priorities: string[];
  /** Existing products, as examples of tone and length. */
  examples: unknown[];
  routines: { key: string; steps: string[]; allowed: { mode: string; ref: number; name: string }[] }[];
};

function prompt(b: Body): string {
  return `You fill in the product card of a personal skincare app. Write in English, in the short, practical tone of the examples.

New product: ${b.product.brand} ${b.product.name}
Ingredients (INCI): ${b.product.inci || "unknown"}
Actives found: ${b.product.actives.join(", ") || "none"}
${b.product.about ? `The brand's own description (marketing; use it for how to apply the product, not for its claims): ${JSON.stringify(b.product.about)}\n` : ""}
Her skin:
${b.skin}

Examples of existing cards:
${JSON.stringify(b.examples)}

Routines, with the only positions allowed for this product ("after" = its own step after that product, "instead" = an alternative to it):
${JSON.stringify(b.routines)}

Rules:
- Base every statement on the ingredient list and on what this kind of product is. Do not invent concentrations or claims; leave a text empty if you cannot tell.
- placements: only routines where the product adds something for her skin, at most one position each, copied exactly from "allowed". An empty list is a good answer. Fewer steps are better.
- "note" in a placement: under 10 words, or empty.
- Do not criticise or rank her other products.
- applicationTime looks like "wait 1min". function is one short sentence.`;
}

/** An error that trying the same model again will not fix, e.g. a bad key or a retired model. */
class PermanentError extends Error {}

async function ask(model: string, timeout: number, key: string, contents: string, schema: unknown): Promise<unknown> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: contents }] }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: schema,
        temperature: 0.2,
        // The default level is too slow for the time limit.
        thinkingConfig: { thinkingLevel: "low" },
      },
    }),
    signal: AbortSignal.timeout(timeout),
  });
  if (!res.ok) {
    const message = `gemini ${res.status} ${(await res.text()).slice(0, 300)}`;
    const permanent = res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429;
    throw permanent ? new PermanentError(message) : new Error(message);
  }
  const data = await res.json();
  const parts = (data.candidates?.[0]?.content?.parts ?? []) as { text?: string; thought?: boolean }[];
  return JSON.parse(parts.filter((p) => !p.thought).map((p) => p.text ?? "").join(""));
}

export default async function handler(req: Request): Promise<Response> {
  if (!(await passwordOk(req.headers.get("x-admin-password")))) return json({ error: "unauthorized" }, 401);
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const key = process.env.GEMINI_API_KEY;
  if (!key) return json({ error: "GEMINI_API_KEY not configured" }, 500);

  const raw = await req.text();
  if (raw.length > MAX_BODY) return json({ error: "too much text" }, 400);
  let contents: string, schema: unknown;
  try {
    const body = JSON.parse(raw) as Body;
    contents = prompt(body);
    const properties = {
      category: list(body.categories),
      function: str,
      faceZones: { type: "ARRAY", items: list(body.zones) },
      frequency: str,
      application: str,
      applicationTime: str,
      tips: str,
      avoids: str,
      priority: list(body.priorities),
      placements: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: { routine: str, mode: list(["after", "instead"]), ref: { type: "INTEGER" }, note: str },
          required: ["routine", "mode", "ref", "note"],
        },
      },
    };
    schema = { type: "OBJECT", properties, required: Object.keys(properties) };
  } catch {
    return json({ error: "invalid request" }, 400);
  }

  const deadline = Date.now() + TOTAL_MS;
  const queue = [...MODELS];
  for (let i = 0; i < MAX_ATTEMPTS && queue.length && deadline - Date.now() > MIN_ATTEMPT_MS; i++) {
    const model = queue.shift()!;
    try {
      const suggestion = await ask(model, Math.min(ATTEMPT_MS, deadline - Date.now()), key, contents, schema);
      return json({ ok: true, suggestion });
    } catch (err) {
      console.error(`suggest failed (${model})`, err);
      if (!(err instanceof PermanentError)) queue.push(model);
      await new Promise((r) => setTimeout(r, PAUSE_MS));
    }
  }
  return json({ error: "no suggestion this time" }, 502);
}
