// Reads a product page on a brand's own site. Shops describe their products in JSON-LD
// (schema.org Product); the ingredients are there or in the text of the page.
import { text } from "./_html.js";

type Json = Record<string, unknown>;
export type BrandPage = { name: string; brand: string; inci: string; image: string; about: string };

const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
const str = (v: unknown) => (typeof v === "string" ? text(v) : "");

function jsonLd(html: string): Json[] {
  const blocks = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)];
  return blocks.flatMap(([, body]) => {
    try {
      // Line breaks inside strings are common, and not valid JSON.
      return list(JSON.parse(body.replace(/[\u0000-\u001f]+/g, " "))).flatMap((x) => (isObject(x) ? [x, ...list(x["@graph"]).filter(isObject)] : []));
    } catch {
      return [];
    }
  });
}
const isA = (x: Json, type: string) => list(x["@type"]).includes(type);

function meta(html: string, property: string): string {
  const tag = html.match(new RegExp(`<meta[^>]*(?:property|name)="${property}"[^>]*>`, "i"))?.[0] ?? "";
  return text(tag.match(/content="([^"]*)"/i)?.[1] ?? "");
}

const COMMON = /\b(aqua|water|eau|glycerin|alcohol|sodium|acid|glycol|parfum|fragrance|phenoxyethanol|tocopherol|extract|oil|gum|dimethicone|niacinamide|citrate|edta|oxide)\b/gi;

/** The list alone: without its heading, formula code or the disclaimer after it. "" when it is not an INCI list. */
export function cleanInci(raw: string): string {
  const inci = raw
    .replace(/^.*?\b(ingredients?|ingr[ée]dients?|ingredientes|ingredienti|inhaltsstoffe|inci)\b\s*(\([^)]*\))?\s*[:\-–]?\s*/i, "")
    .replace(/\(?\s*(F\.?I\.?L\.?|code)\s[A-Z0-9/ .-]+\)?.*$/i, "")
    .replace(/\s+(precau[çc][õo]es|precautions?|precauciones|warnings?|advert[êe]ncias?)\b.*$/i, "")
    .replace(/\.\s+[A-ZÀ-Ý][a-zà-ÿ]+ [a-zà-ÿ].*$/, "")
    .replace(/[\s.;,]+$/, "");
  const names = inci.split(/,(?!\d)/);
  const plausible = names.length >= 5 && (inci.match(COMMON)?.length ?? 0) >= 3 && inci.length / names.length < 45;
  // "Free of alcohol, oil and soap, so it is…" is a sentence, not a list.
  const sentence = (inci.match(/\b(and|the|is|it|for|your|with|para|com|que|uma?)\b/gi)?.length ?? 0) > 1;
  return plausible && !sentence ? inci : "";
}

function findInci(html: string): string {
  const blocks = html
    .replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " ")
    .split(/<\/?(?:p|div|section|article|li|ul|td|tr|h[1-6]|details|summary|button|aside|dd|dt)\b[^>]*>/i)
    .filter((b) => b.split(",").length > 4)
    .map((b) => cleanInci(text(b)));
  // A page may also list a few "key ingredients"; the full list is the longest.
  return blocks.reduce((best, b) => (b.length > best.length ? b : best), "");
}

export function parseBrandPage(html: string, url: string): BrandPage | null {
  const data = jsonLd(html);
  const product = data.find((x) => isA(x, "Product")) ?? data.find((x) => isA(x, "ProductGroup"));
  // Without this it could be any page: a list of products, an error, a "checking your browser" screen.
  if (!product && meta(html, "og:type") !== "product") return null;
  const p = product ?? {};

  const listed = list(p.additionalProperty).filter(isObject).find((x) => /ingredient|inci/i.test(str(x.name)));
  const picture = list(p.image)[0] ?? (product ? undefined : meta(html, "og:image"));
  const src = isObject(picture) ? picture.contentUrl ?? picture.url : picture;
  let image = "";
  try { if (typeof src === "string" && src) image = new URL(src.replace(/&amp;/g, "&"), url).href; } catch { /* no photo */ }

  const steps = data.filter((x) => isA(x, "HowTo")).flatMap((x) => list(x.step)).filter(isObject).map((s) => str(s.text));
  return {
    name: str(p.name) || meta(html, "og:title"),
    brand: isObject(p.brand) ? str(p.brand.name) : str(p.brand),
    inci: cleanInci(str(listed?.value)) || findInci(html),
    image,
    about: [str(p.description), ...steps].filter(Boolean).join(" ").slice(0, 1500),
  };
}
