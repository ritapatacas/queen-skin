// Plain text out of a piece of HTML.
const ENTITIES: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };
export const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, "")
    .replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (all, dec, hex, name) =>
      name ? ENTITIES[name.toLowerCase()] ?? all : String.fromCodePoint(dec ? Number(dec) : parseInt(hex, 16)))
    .replace(/\u200b/g, "")
    .replace(/\s+/g, " ")
    .trim();
