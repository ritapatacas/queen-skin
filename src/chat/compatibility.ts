// Turns the user's latest message into a short, computed compatibility briefing.
// The conflicts come from src/data (checkPair), not from the model, so the answer
// is the same whichever provider replies. The briefing is appended to that turn's
// system prompt only when the message names at least one product.

import { checkPair, type Conflict } from "../data/activeRules";
import { parseName } from "../manage/edits";
import type { Product } from "../data/products";
import { ROUTINES } from "../data/routines";

/** `ingredients` must be passed, even when undefined: without them every clash goes unnoticed. */
export type ProductRef = Pick<Product, "id" | "name" | "faceZones"> & { ingredients: Product["ingredients"] };

/** Titles of the routines that have both products in different steps (alternatives included). */
const sharedRoutines = (a: number, b: number) => [...new Set(ROUTINES.filter((r) => {
  const stepOf = (id: number) => r.steps.findIndex((s) => s.productId === id || s.alternatives?.includes(id));
  return stepOf(a) >= 0 && stepOf(b) >= 0 && stepOf(a) !== stepOf(b);
}).map((r) => r.title))];

/** The general rules are cautious; a pair her routines already use is no ban, only a caution. */
function verdict(a: ProductRef, b: ProductRef, [c]: Conflict[]): { ban: boolean; text: string } {
  const routines = c.source === "active-rule" ? sharedRoutines(a.id, b.id) : [];
  return routines.length
    ? { ban: false, text: `already used together in her ${routines.join(" and ")} routine; fine there, but skip one if the skin is irritated` }
    : { ban: true, text: c.reason };
}

// Lower-case fragments people are likely to type for each product id.
const ALIASES: Record<number, string[]> = {
  15: ["blooming"],
  16: ["pure active", "charcoal", "carvão", "carvao"],
  4: ["effaclar lotion", "astringent", "astringente"],
  5: ["peeling", "galénic", "galenic", "pureté", "purete"],
  2: ["b3", "liftactiv b3"],
  3: ["effaclar sérum", "effaclar serum", "ultra concentr"],
  9: ["effaclar a.i", "effaclar ai"],
  19: ["pimple patch", "patch"],
  8: ["cicaplast"],
  6: ["q10", "eye cream", "creme de olhos"],
  10: ["collagen specialist", "liftactiv collagen"],
  11: ["re-lift", "relift"],
  7: ["hydrabio"],
  14: ["vinergetic"],
  17: ["vino-source", "vinosource", "sorbet"],
  18: ["vino-pure", "vinopure"],
  12: ["normaderm"],
  13: ["spf", "cerave", "lotion am", "protetor solar"],
};

/** For products added in the app: the full name, and the words shown large. */
function aliasesOf(p: ProductRef): string[] {
  const big = parseName(p.name).filter((w) => w.big).map((w) => w.text).join(" ");
  return [p.name.replace(/\*/g, ""), big].map((s) => s.toLowerCase()).filter((s) => s.length > 2);
}

function mentioned(text: string, products: ProductRef[]): ProductRef[] {
  const t = text.toLowerCase();
  return products.filter((p) => (ALIASES[p.id] ?? aliasesOf(p)).some((a) => t.includes(a)));
}

/** Returns "" when the message names no known product. */
export function compatibilityContext(userText: string, products: ProductRef[]): string {
  const hits = mentioned(userText, products);
  if (hits.length === 0) return "";

  const lines: string[] = [];
  for (const p of hits) {
    const info = p.ingredients;
    const actives = info?.actives.length ? info.actives.join(", ") : info ? "no relevant actives" : "unknown";
    lines.push(`### ${p.name} — actives: ${actives} (data: ${info?.status ?? "unknown"})`);

    const conflicts = products
      .filter((o) => o.id !== p.id)
      .map((o) => ({ o, c: checkPair(p, o) }))
      .filter((x) => x.c.length > 0);
    if (conflicts.length === 0) {
      lines.push("Conflicts with her other products: none known.");
    } else {
      const all = conflicts.map(({ o, c }) => ({ o, ...verdict(p, o, c) }));
      const [bans, cautions] = [all.filter((x) => x.ban), all.filter((x) => !x.ban)];
      if (bans.length) lines.push("Do NOT combine in the same routine/night with:", ...bans.map((x) => `- ${x.o.name}: ${x.text}`));
      if (cautions.length) lines.push("With care:", ...cautions.map((x) => `- ${x.o.name}: ${x.text}`));
    }
  }

  if (hits.length >= 2) {
    lines.push("### Direct answer for the products she named together");
    for (let i = 0; i < hits.length; i++) {
      for (let j = i + 1; j < hits.length; j++) {
        const c = checkPair(hits[i], hits[j]);
        const v = c.length ? verdict(hits[i], hits[j], c) : null;
        lines.push(
          `- ${hits[i].name} + ${hits[j].name}: ` + (v ? `${v.ban ? "CONFLICT" : "OK WITH CARE"} — ${v.text}` : "no known conflict"),
        );
      }
    }
  }

  return (
    "## Computed compatibility (authoritative — built from her product data; never contradict it)\n" +
    "Use only this for compatibility. A product not listed as a conflict has no known conflict; " +
    "if a product she mentions is not one she owns, say you cannot check it.\n" +
    "Reply in at most 2 sentences: the verdict, then one short reason. Do not add alternatives or schedules unless she asks.\n\n" +
    lines.join("\n")
  );
}
