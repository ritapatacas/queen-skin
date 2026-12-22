// Vercel edge function: saves the product list edited in the app (src/manage/ManagePage.tsx)
// by committing src/data/products.json to GitHub; Vercel then redeploys.
// Env vars (Vercel dashboard): ADMIN_PASSWORD, GITHUB_TOKEN (fine-grained, Contents: read & write,
// this repo only). Optional: GITHUB_REPO (default ritapatacas/queen-skin), GITHUB_BRANCH (default main).
export const config = { runtime: "edge" };

const PRODUCTS_PATH = "src/data/products.json";
const MAX_IMAGE_BYTES = 3_000_000;

const REQUIRED_STRINGS = ["name", "brand", "category", "url", "image", "function", "frequency", "application", "applicationTime", "tips", "avoids", "priority"];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

async function passwordOk(given: string | null): Promise<boolean> {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || !given) return false;
  // Constant-time compare via SHA-256 digests (same length regardless of input).
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(given)),
    crypto.subtle.digest("SHA-256", enc.encode(expected)),
  ]);
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

function validate(products: unknown): string | null {
  if (!Array.isArray(products) || products.length === 0) return "products must be a non-empty array";
  const ids = new Set<number>();
  for (const p of products as Record<string, unknown>[]) {
    if (typeof p !== "object" || p === null) return "invalid product";
    if (!Number.isInteger(p.id)) return "product id must be an integer";
    if (ids.has(p.id as number)) return `duplicate id ${p.id}`;
    ids.add(p.id as number);
    for (const k of REQUIRED_STRINGS) if (typeof p[k] !== "string") return `product ${p.id}: ${k} must be a string`;
    if (!Array.isArray(p.faceZones) || !p.faceZones.every((z) => typeof z === "string")) return `product ${p.id}: faceZones`;
    if (typeof p.finished !== "boolean") return `product ${p.id}: finished must be boolean`;
    if (p.runningLow !== undefined && typeof p.runningLow !== "boolean") return `product ${p.id}: runningLow must be boolean`;
  }
  for (const p of products as Record<string, unknown>[]) {
    const r = p.replacedBy;
    if (r !== undefined && r !== null && (r === p.id || !ids.has(r as number))) return `product ${p.id}: replacedBy must be another product`;
  }
  return null;
}

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

async function github(path: string, init: RequestInit = {}): Promise<Response> {
  const repo = process.env.GITHUB_REPO ?? "ritapatacas/queen-skin";
  return fetch(`https://api.github.com/repos/${repo}/contents/${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "queen-skin-admin",
      "Content-Type": "application/json",
    },
  });
}

async function putFile(path: string, base64: string, message: string, sha?: string): Promise<Response> {
  const branch = process.env.GITHUB_BRANCH ?? "main";
  return github(path, { method: "PUT", body: JSON.stringify({ message, content: base64, branch, ...(sha ? { sha } : {}) }) });
}

async function readProducts(): Promise<{ sha: string; products: unknown } | { error: number }> {
  const res = await github(`${PRODUCTS_PATH}?ref=${process.env.GITHUB_BRANCH ?? "main"}`);
  if (!res.ok) return { error: res.status };
  const { sha, content } = (await res.json()) as { sha: string; content: string };
  const text = new TextDecoder().decode(Uint8Array.from(atob(content.replace(/\s/g, "")), (c) => c.charCodeAt(0)));
  return { sha, products: JSON.parse(text) };
}

export default async function handler(req: Request): Promise<Response> {
  if (!(await passwordOk(req.headers.get("x-admin-password")))) return json({ error: "unauthorized" }, 401);

  // GET checks the password and returns the saved list, which can be newer than the
  // one in the deployed bundle. Without a readable GitHub it still confirms the password.
  if (req.method === "GET") {
    const current = process.env.GITHUB_TOKEN ? await readProducts().catch(() => null) : null;
    return json({ ok: true, products: current && "products" in current ? current.products : null });
  }
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  if (!process.env.GITHUB_TOKEN) return json({ error: "GITHUB_TOKEN not configured" }, 500);

  let body: { products?: unknown; base?: unknown; images?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid JSON" }, 400);
  }
  const err = validate(body.products);
  if (err) return json({ error: err }, 400);

  const current = await readProducts();
  if ("error" in current) return json({ error: `GitHub read failed (${current.error})` }, 502);

  // Optimistic concurrency: the client edited the list it was served. If the file on
  // GitHub has changed since (another save not yet deployed), refuse instead of overwriting.
  if (body.base !== undefined && JSON.stringify(current.products) !== JSON.stringify(body.base)) {
    return json({ error: "conflict" }, 409);
  }

  // Images first, so the JSON never points to a missing file.
  const images = (body.images ?? []) as { name?: unknown; base64?: unknown }[];
  if (!Array.isArray(images)) return json({ error: "invalid images" }, 400);
  for (const image of images) {
    if (typeof image?.name !== "string" || !/^[a-z0-9-]+\.png$/.test(image.name) || typeof image.base64 !== "string") {
      return json({ error: "invalid image" }, 400);
    }
    if (image.base64.length * 0.75 > MAX_IMAGE_BYTES) return json({ error: "image too large (max 3 MB)" }, 400);
  }
  for (const { name, base64 } of images as { name: string; base64: string }[]) {
    for (const dir of ["square", "cropped"]) {
      const res = await putFile(`public/products/${dir}/${name}`, base64, `data: add image ${name} from app`);
      if (!res.ok && res.status !== 422) return json({ error: `GitHub image upload failed (${res.status})` }, 502);
    }
  }

  const text = JSON.stringify(body.products, null, 2) + "\n";
  const res = await putFile(PRODUCTS_PATH, toBase64(text), "data: update products from app", current.sha);
  if (res.status === 409) return json({ error: "conflict" }, 409);
  if (!res.ok) return json({ error: `GitHub write failed (${res.status})` }, 502);
  return json({ ok: true });
}
