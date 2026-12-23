// Vercel edge function: reads a product from its page on the brand's site, or finds it on
// inkeedecoder.com (formerly INCIDecoder).
//   GET /api/lookup?url=https... → the same answer as ?slug=, plus `about` (what the brand says);
//                                  `inci` is "" when the page does not list the ingredients
//   GET /api/lookup?q=brand+name  → { results: [{ slug, name }] }
//   GET /api/lookup?slug=...      → { name, brand, inci, url, image } (image as a data URL,
//                                   so the browser can cut it out on a canvas)
// The pages are plain HTML; if their markup changes, the parsers below are what to fix.
import { json, passwordOk, toBase64 } from "./_auth.js";
import { parseBrandPage } from "./_brandPage.js";
import { text } from "./_html.js";

export const config = { runtime: "edge" };

const SITE = "https://inkeedecoder.com";
const IMAGE_HOST = "https://incidecoder-content.storage.googleapis.com/";
const MAX_IMAGE_BYTES = 6_000_000;
const MAX_PAGE_BYTES = 4_000_000;
const MAX_REDIRECTS = 4;
const TIMEOUT_MS = 10_000;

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

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** The site also returns lookalikes from other brands; the query starts with the brand. */
export function sameBrand<T extends { name: string }>(results: T[], query: string): T[] {
  const brand = plain(query).split(/\s+/).find((w) => w.length > 2 && w !== "the");
  return brand ? results.filter((r) => plain(r.name).includes(brand)) : results;
}

/** The site wants every word to match, so drop words from the end until something does. */
async function search(query: string) {
  const words = query.split(/\s+/).filter(Boolean);
  for (let n = words.length, tries = 0; n > 0 && tries < 4; n--, tries++) {
    const results = sameBrand(parseSearch(await page(`/search?query=${encodeURIComponent(words.slice(0, n).join(" "))}`)), query);
    if (results.length) return results.slice(0, 8);
  }
  return [];
}

/** Only public https sites: the address comes from the page, so nothing internal may be reached. */
export function publicUrl(value: string): URL | null {
  let url: URL;
  try { url = new URL(value); } catch { return null; }
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  const named = /^([a-z0-9-]+\.)+[a-z][a-z0-9-]*$/.test(host) && !/\.(local|localhost|internal|lan|home|arpa|test|ts\.net)$/.test(host);
  return url.protocol === "https:" && !url.port && !url.username && !url.password && named ? url : null;
}

/** Follows redirects by hand, so each address is checked. */
async function getPublic(value: string): Promise<{ res: Response; url: string }> {
  let next = value;
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    const url = publicUrl(next);
    if (!url) throw new Error("address not allowed");
    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS), headers: { Accept: "text/html,image/*,*/*", "Accept-Language": "en,pt;q=0.8" } });
    const location = res.status >= 300 && res.status < 400 && res.headers.get("location");
    if (!location) return { res, url: url.href };
    next = new URL(location, url).href;
  }
  throw new Error("too many redirects");
}

async function brandPage(address: string) {
  const { res, url } = await getPublic(address);
  if (!res.ok || !(res.headers.get("content-type") ?? "").includes("html")) return null;
  const bytes = await res.arrayBuffer();
  if (bytes.byteLength > MAX_PAGE_BYTES) return null;
  const found = parseBrandPage(new TextDecoder().decode(bytes), url);
  if (!found) return null;
  const image = found.image ? await dataUrl(found.image).catch(() => "") : "";
  return { ...found, image, url };
}

async function dataUrl(url: string): Promise<string> {
  const { res } = await getPublic(url);
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !/^image\/(png|jpe?g|webp|avif|gif)/.test(type)) return "";
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length > MAX_IMAGE_BYTES) return "";
  return `data:${type};base64,${toBase64(bytes)}`;
}

export default async function handler(req: Request): Promise<Response> {
  if (!(await passwordOk(req.headers.get("x-admin-password")))) return json({ error: "unauthorized" }, 401);
  if (req.method !== "GET") return json({ error: "method not allowed" }, 405);

  const params = new URL(req.url).searchParams;
  const slug = params.get("slug");
  const address = params.get("url");
  if (address) {
    if (!publicUrl(address)) return json({ error: "that link can’t be used" }, 400);
    try {
      const found = await brandPage(address);
      return found ? json({ ok: true, ...found }) : json({ error: "no product could be read on that page" }, 502);
    } catch (err) {
      console.error("brand page failed", err);
      return json({ error: "that site did not answer" }, 502);
    }
  }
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
