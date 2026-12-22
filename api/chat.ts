// Vercel edge function: proxies chat requests to Gemini so the API key
// (GEMINI_API_KEY env var, set in the Vercel dashboard) never reaches the browser.
// Also queries safespot's public infer-api (SAFESPOT_API_URL/SAFESPOT_API_KEY,
// see juno-dotfiles/safespotapi/README.md#exposing-v1infer) at the same time and
// streams back whichever provider answers successfully first; the other request
// is aborted.
export const config = { runtime: "edge" };

const MODEL = "gemini-3.8-flash";
// Headers go out immediately (see handler), so the 25s first-byte limit no longer
// applies; this only caps how long we wait for a provider. safespot's Ollama leg
// can take 30s+ with the full catalogue prompt.
const TIMEOUT_MS = 80_000;
const PING_MS = 10_000;
// TEMPORARY: set to true to test safespot alone. Revert to true afterwards.
const GEMINI_ENABLED = false;

type Msg = { role: "user" | "model"; parts: { text: string }[] };

function sseChunk(text: string): string {
  return `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] })}\n\n`;
}

function textStream(text: string): ReadableStream {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(sseChunk(text)));
      controller.close();
    },
  });
}

async function callGemini(apiKey: string, systemPrompt: string, contents: Msg[], signal: AbortSignal): Promise<Response> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:streamGenerateContent?alt=sse&key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: systemPrompt }] }, contents }),
      signal,
    },
  );
  if (!res.ok || !res.body) throw new Error(`gemini error ${res.status} ${await res.text().catch(() => "")}`);
  return new Response(res.body, { status: 200, headers: { "Content-Type": "text/event-stream" } });
}

async function callSafespot(
  baseUrl: string,
  apiKey: string,
  systemPrompt: string,
  contents: Msg[],
  signal: AbortSignal,
): Promise<Response> {
  const messages = [
    { role: "system", content: systemPrompt },
    ...contents.map((m) => ({
      role: m.role === "model" ? "assistant" : "user",
      content: m.parts.map((p) => p.text).join(""),
    })),
  ];

  const res = await fetch(`${baseUrl.replace(/\/+$/, "")}/v1/infer`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model: "assistant-default", messages, stream: false }),
    signal,
  });
  if (!res.ok) throw new Error(`safespot error ${res.status}`);
  const data = await res.json();
  const text = data.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text) throw new Error("safespot returned no content");
  return new Response(textStream(text), { status: 200, headers: { "Content-Type": "text/event-stream" } });
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const { systemPrompt, compactPrompt, contents } = await req.json();
  if (!Array.isArray(contents) || typeof systemPrompt !== "string") {
    return new Response("Bad request", { status: 400 });
  }

  const geminiKey = process.env.GEMINI_API_KEY;
  const safespotUrl = process.env.SAFESPOT_API_URL;
  const safespotKey = process.env.SAFESPOT_API_KEY;

  // One controller per provider so the loser can be cancelled once the winner answers.
  const controllers = { gemini: new AbortController(), safespot: new AbortController() };
  const timer = setTimeout(() => Object.values(controllers).forEach((c) => c.abort()), TIMEOUT_MS);

  const attempts: Promise<{ provider: keyof typeof controllers; res: Response }>[] = [];
  if (GEMINI_ENABLED && geminiKey) {
    attempts.push(
      callGemini(geminiKey, systemPrompt, contents, controllers.gemini.signal)
        .then((res) => ({ provider: "gemini" as const, res }))
        .catch((err) => {
          console.error("gemini failed", err);
          throw err;
        }),
    );
  }
  if (safespotUrl && safespotKey) {
    attempts.push(
      callSafespot(safespotUrl, safespotKey, typeof compactPrompt === "string" ? compactPrompt : systemPrompt, contents, controllers.safespot.signal)
        .then((res) => ({ provider: "safespot" as const, res }))
        .catch((err) => {
          console.error("safespot failed", err);
          throw err;
        }),
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      // Send something right away so Vercel sees an initial response; SSE comment
      // lines are ignored by the client parser.
      controller.enqueue(encoder.encode(": ping\n\n"));
      const ping = setInterval(() => controller.enqueue(encoder.encode(": ping\n\n")), PING_MS);
      try {
        const { provider, res } = await Promise.any(attempts);
        for (const [name, c] of Object.entries(controllers)) if (name !== provider) c.abort();
        const reader = res.body!.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          controller.enqueue(value);
        }
      } catch {
        // Both providers failed or timed out: the client sees an empty reply and shows its error.
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: "Chat is temporarily unavailable" })}\n\n`));
      } finally {
        clearTimeout(timer);
        clearInterval(ping);
        controller.close();
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform" },
  });
}
