// Vercel edge function: asks Gemini how a new product should be used and where it fits in
// the routines. The page sends only the positions its own rules allow (src/data/placement.ts)
// and checks the answer against them again, so the model cannot create a clash.
import { json, passwordOk } from "./_auth.js";

export const config = { runtime: "edge" };

const MODEL = "gemini-3.8-flash";
// Edge functions must start answering within 25 s.
const TIMEOUT_MS = 22_000;
const MAX_BODY = 40_000;

const str = { type: "STRING" };
const list = (values: string[]) => ({ type: "STRING", enum: values });

type Body = {
  product: { brand: string; name: string; inci: string; actives: string[] };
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
- applicationTime looks like "wait 1min". function is one short sentence.`;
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

  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: contents }] }],
        generationConfig: { responseMimeType: "application/json", responseSchema: schema, temperature: 0.2 },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`gemini ${res.status} ${(await res.text()).slice(0, 300)}`);
    const data = await res.json();
    const parts = (data.candidates?.[0]?.content?.parts ?? []) as { text?: string; thought?: boolean }[];
    return json({ ok: true, suggestion: JSON.parse(parts.filter((p) => !p.thought).map((p) => p.text ?? "").join("")) });
  } catch (err) {
    console.error("suggest failed", err);
    return json({ error: "no suggestion this time" }, 502);
  }
}
