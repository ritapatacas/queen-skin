import { afterEach, beforeEach, expect, it, vi } from "vitest";
import handler from "../../api/suggest";

const ok = () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"category":"Serum"}' }] } }] }));
const fail = (status: number) => new Response("no", { status });

/** Runs the function with Gemini answering `reply(n)` to the nth request. */
async function run(reply: (n: number) => Response) {
  let calls = 0;
  vi.stubGlobal("fetch", async () => reply(++calls));
  const body = JSON.stringify({ product: { brand: "a", name: "b", inci: "", actives: [] }, skin: "", categories: [], zones: [], priorities: [], examples: [], routines: [] });
  const pending = handler(new Request("http://x/api/suggest", { method: "POST", headers: { "x-admin-password": "pw" }, body }));
  let done = false;
  void pending.finally(() => { done = true; });
  while (!done) await vi.advanceTimersByTimeAsync(100);
  return { status: (await pending).status, calls };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("ADMIN_PASSWORD", "pw");
  vi.stubEnv("GEMINI_API_KEY", "key");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("tries another model when one is overloaded", async () => {
  expect(await run((n) => (n === 1 ? fail(503) : ok()))).toEqual({ status: 200, calls: 2 });
});

it("asks each model only once when the error is permanent", async () => {
  expect(await run(() => fail(400))).toEqual({ status: 502, calls: 3 });
});

it("gives up after six attempts", async () => {
  expect(await run(() => fail(503))).toEqual({ status: 502, calls: 6 });
});
