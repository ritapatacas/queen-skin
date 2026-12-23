// Vercel edge function: saves the product list edited in the app (src/manage/ManagePage.tsx)
// by committing src/data/products.json to GitHub; Vercel then redeploys.
// Env vars (Vercel dashboard): ADMIN_PASSWORD, GITHUB_TOKEN (fine-grained, Contents: read & write,
// this repo only). Optional: GITHUB_REPO (default ritapatacas/queen-skin), GITHUB_BRANCH (default main).
import { json, passwordOk, toBase64 } from "./_auth.js";

export const config = { runtime: "edge" };

const PRODUCTS_PATH = "src/data/products.json";
const MAX_IMAGE_BYTES = 3_000_000;
const SIZES = ["square", "cropped"] as const;

const REQUIRED_STRINGS = ["name", "brand", "category", "url", "image", "function", "frequency", "application", "applicationTime", "tips", "avoids", "priority"];

const isStrings = (v: unknown) => Array.isArray(v) && v.every((x) => typeof x === "string");

function validate(products: unknown): string | null {
  if (!Array.isArray(products) || products.length === 0) return "products must be a non-empty array";
  const ids = new Set<number>();
  for (const p of products as Record<string, unknown>[]) {
    if (typeof p !== "object" || p === null) return "invalid product";
    if (!Number.isInteger(p.id)) return "product id must be an integer";
    if (ids.has(p.id as number)) return `duplicate id ${p.id}`;
    ids.add(p.id as number);
    for (const k of REQUIRED_STRINGS) if (typeof p[k] !== "string") return `product ${p.id}: ${k} must be a string`;
    if (!isStrings(p.faceZones)) return `product ${p.id}: faceZones`;
    if (typeof p.finished !== "boolean") return `product ${p.id}: finished must be boolean`;
    if (p.color !== undefined && (typeof p.color !== "string" || !/^var\(--[a-z-]+\)$/.test(p.color))) return `product ${p.id}: invalid color`;
    if (p.runningLow !== undefined && typeof p.runningLow !== "boolean") return `product ${p.id}: runningLow must be boolean`;
    const ing = p.ingredients as Record<string, unknown> | undefined;
    if (ing !== undefined && (typeof ing !== "object" || ing === null || !isStrings(ing.actives) || (ing.inci !== null && typeof ing.inci !== "string") || typeof ing.status !== "string")) {
      return `product ${p.id}: invalid ingredients`;
    }
  }
  for (const p of products as Record<string, unknown>[]) {
    if (p.placements !== undefined) {
      const ok = Array.isArray(p.placements) && p.placements.every((x) =>
        typeof x?.routine === "string" && (x.mode === "after" || x.mode === "instead") && ids.has(x.ref) && x.ref !== p.id && typeof x.note === "string");
      if (!ok) return `product ${p.id}: invalid placements`;
    }
    const r = p.replacedBy;
    if (r !== undefined && r !== null && (r === p.id || !ids.has(r as number))) return `product ${p.id}: replacedBy must be another product`;
  }
  return null;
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
  const images = (body.images ?? []) as { name?: unknown; square?: unknown; cropped?: unknown }[];
  if (!Array.isArray(images)) return json({ error: "invalid images" }, 400);
  for (const image of images) {
    if (typeof image?.name !== "string" || !/^[a-z0-9-]+\.png$/.test(image.name)) return json({ error: "invalid image" }, 400);
    for (const dir of SIZES) {
      const base64 = image[dir];
      if (typeof base64 !== "string") return json({ error: "invalid image" }, 400);
      if (base64.length * 0.75 > MAX_IMAGE_BYTES) return json({ error: "image too large (max 3 MB)" }, 400);
    }
  }
  for (const image of images as Record<"name" | (typeof SIZES)[number], string>[]) {
    for (const dir of SIZES) {
      const path = `public/products/${dir}/${image.name}`;
      const message = `data: add image ${image.name} from app`;
      let res = await putFile(path, image[dir], message);
      // 422: the file exists (left by a save that failed halfway, or unused): replace it.
      if (res.status === 422) {
        const old = await github(`${path}?ref=${process.env.GITHUB_BRANCH ?? "main"}`);
        if (old.ok) res = await putFile(path, image[dir], message, ((await old.json()) as { sha: string }).sha);
      }
      if (!res.ok) return json({ error: `GitHub image upload failed (${res.status})` }, 502);
    }
  }

  const text = JSON.stringify(body.products, null, 2) + "\n";
  const res = await putFile(PRODUCTS_PATH, toBase64(new TextEncoder().encode(text)), "data: update products from app", current.sha);
  if (res.status === 409) return json({ error: "conflict" }, 409);
  if (!res.ok) return json({ error: `GitHub write failed (${res.status})` }, 502);
  return json({ ok: true });
}
