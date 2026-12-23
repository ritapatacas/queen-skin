// Vercel edge function: finds a product on inkeedecoder.com (formerly INCIDecoder).
//   GET /api/lookup?q=brand+name  → { results: [{ slug, name }] }
//   GET /api/lookup?slug=...      → { name, brand, inci, url, image } (image as a data URL,
//                                   so the browser can cut it out on a canvas)
// The pages are plain HTML; if their markup changes, the parsers below are what to fix.
import { json, passwordOk, toBase64 } from "./_auth.js";

export const config = { runtime: "edge" };

const SITE = "https://inkeedecoder.com";
const IMAGE_HOST = "https://incidecoder-content.storage.googleapis.com/";
const MAX_IMAGE_BYTES = 6_000_000;
const TIMEOUT_MS = 10_000;

const ENTITIES: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };
const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, "")
    .replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (all, dec, hex, name) =>
      name ? ENTITIES[name.toLowerCase()] ?? all : String.fromCodePoint(dec ? Number(dec) : parseInt(hex, 16)))
    .replace(/\u200b/g, "")
    .replace(/\s+/g, " ")
    .trim();

export function parseSearch(html: string): { slug: string; name: string }[] {
  const links = html.matchAll(/<a href="\/products\/([a-z0-9-]+)" class="[^"]*simpletextlistitem[^"]*">([\s\S]*?)<\/a>/g);
  return [...links].map(([, slug, name]) => ({ slug, name: text(name) }));
}

export function parseProduct(html: string): { name: string; brand: string; inci: string; image: string } | null {
  const name = html.match(/id="product-title"[^>]*>([\s\S]*?)<\//)?.[1];
  if (!name) return null;
  const brand = html.match(/id="product-brand-title"[^>]*>([\s\S]*?)<\/span>|id="product-brand-title"[^>]*>([\s\S]*?)<\/a>/);
  // "Ingredients overview": the short list, up to the next section.
  const overview = html.match(/id="showmore-section-ingredlist-short"([\s\S]*?)(?:<h2|id="ingredlist-highlights-section")/)?.[1] ?? "";
  const inci = [...overview.matchAll(/class="ingred-link[^"]*"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => text(m[1])).join(", ");
  const image = html.match(/id="product-main-image"[\s\S]*?<img src="([^"]+)"/)?.[1] ?? "";
  return { name: text(name), brand: text(brand?.[1] ?? brand?.[2] ?? ""), inci, image: image.startsWith(IMAGE_HOST) ? image : "" };
}

const get = (url: string) => fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });

async function page(path: string): Promise<string> {
  const res = await get(SITE + path);
  if (!res.ok) throw new Error(`inkeedecoder ${res.status}`);
  return res.text();
}

/** The site wants every word to match, so drop words from the end until something does. */
async function search(query: string) {
  const words = query.split(/\s+/).filter(Boolean);
  for (let n = words.length, tries = 0; n > 0 && tries < 3; n--, tries++) {
    const results = parseSearch(await page(`/search?query=${encodeURIComponent(words.slice(0, n).join(" "))}`));
    if (results.length) return results.slice(0, 8);
  }
  return [];
}

async function dataUrl(url: string): Promise<string> {
  const res = await get(url);
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !type.startsWith("image/")) return "";
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length > MAX_IMAGE_BYTES) return "";
  return `data:${type};base64,${toBase64(bytes)}`;
}

export default async function handler(req: Request): Promise<Response> {
  if (!(await passwordOk(req.headers.get("x-admin-password")))) return json({ error: "unauthorized" }, 401);
  if (req.method !== "GET") return json({ error: "method not allowed" }, 405);

  const params = new URL(req.url).searchParams;
  const slug = params.get("slug");
  const q = params.get("q")?.trim().slice(0, 120);
  try {
    if (slug) {
      if (!/^[a-z0-9-]+$/.test(slug)) return json({ error: "invalid product" }, 400);
      const product = parseProduct(await page(`/products/${slug}`));
      if (!product) return json({ error: "could not read the product page" }, 502);
      // Without a photo the ingredients are still worth having.
      const image = product.image ? await dataUrl(product.image).catch(() => "") : "";
      return json({ ok: true, ...product, image, url: `${SITE}/products/${slug}` });
    }
    if (q) return json({ ok: true, results: await search(q) });
    return json({ error: "nothing to look up" }, 400);
  } catch (err) {
    console.error("lookup failed", err);
    return json({ error: "inkeedecoder.com did not answer" }, 502);
  }
}
