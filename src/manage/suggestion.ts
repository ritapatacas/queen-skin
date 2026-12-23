// What is sent to api/suggest.ts, and what is kept of the answer.
import { SKIN_PROFILE } from "../chat/buildSystemPrompt";
import { defaultOption, placementOptions, type Option } from "../data/placement";
import { CATEGORY_ORDER, plainName, type Placement, type Product } from "../data/products";
import { BASE_ROUTINES, designedRoutines } from "../data/routines";

export const PRIORITIES = [["essencial", "essential"], ["muito_util", "very useful"], ["complementar", "complementary"]];
export const ZONES = [["forehead", "Forehead"], ["cheeks", "Cheeks"], ["nose", "Nose"], ["chin", "Chin"], ["eyes", "Eye contour"], ["neck", "Neck"], ["spot", "Active lesion"]];
const TEXTS = ["function", "frequency", "application", "applicationTime", "tips", "avoids"] as const;

export type Suggestion = Partial<Pick<Product, "category" | "faceZones" | "priority" | (typeof TEXTS)[number]>> & { placements: Placement[] };

/** Products the base routines are built on are edited in routines.ts, not placed from here. */
export const canBePlaced = (id: number) => !BASE_ROUTINES.some((r) => r.steps.some((s) => s.productId === id));

const same = (a: Option, b: Option) => a.mode === b.mode && a.ref === b.ref;

export function suggestionRequest(product: Product, all: Product[], about = "") {
  const products = all.filter((p) => p.id !== product.id);
  const name = (id: number) => plainName(products.find((p) => p.id === id)!);
  const example = (id: number) => {
    const p = products.find((x) => x.id === id);
    return p ? [{ name: plainName(p), category: p.category, ...Object.fromEntries(TEXTS.map((k) => [k, p[k]])) }] : [];
  };
  return {
    product: { brand: product.brand, name: plainName(product), inci: product.ingredients?.inci ?? "", actives: product.ingredients?.actives ?? [], about },
    skin: SKIN_PROFILE.trim(),
    categories: CATEGORY_ORDER,
    zones: ZONES.map(([id]) => id),
    priorities: PRIORITIES.map(([id]) => id),
    examples: [7, 3].flatMap(example),
    routines: designedRoutines(products).flatMap((r) => {
      // The category is not known yet, and it decides what the product can replace.
      const allowed: Option[] = [];
      let key = "";
      for (const category of CATEGORY_ORDER) {
        const o = placementOptions({ ...product, category }, r, products);
        key = o.key;
        for (const x of o.options) if (!allowed.some((y) => same(x, y))) allowed.push(x);
      }
      return allowed.length ? [{ key, steps: r.steps.map((s) => s.name), allowed: allowed.map((x) => ({ ...x, name: name(x.ref) })) }] : [];
    }),
  };
}

/** Every routine, with the positions the rules allow for this product. */
export function routineChoices(product: Product, all: Product[]) {
  const products = all.filter((p) => p.id !== product.id);
  return designedRoutines(products).map((r) => {
    const options = placementOptions(product, r, products);
    return { ...options, preset: defaultOption(product, options.options, products) };
  });
}

/** Drops placements the rules no longer allow, e.g. after the category or the actives changed. */
export function allowedPlacements(product: Product, placements: Placement[], products: Product[]): Placement[] {
  return routineChoices(product, products).flatMap(({ key, options, preset }) => {
    const mine = placements.find((p) => p.routine === key);
    if (!mine || !preset) return [];
    return [options.some((o) => same(o, mine)) ? mine : { ...mine, ...preset }];
  });
}

/** Keeps only the parts of the model's answer that are valid. */
export function readSuggestion(answer: unknown): Suggestion {
  const a = (typeof answer === "object" && answer ? answer : {}) as Record<string, unknown>;
  const out: Suggestion = { placements: [] };
  for (const k of TEXTS) if (typeof a[k] === "string" && a[k].trim()) out[k] = a[k].trim();
  if (CATEGORY_ORDER.includes(a.category as string)) out.category = a.category as string;
  if (PRIORITIES.some(([id]) => id === a.priority)) out.priority = a.priority as string;
  if (Array.isArray(a.faceZones)) {
    const zones = ZONES.map(([id]) => id).filter((id) => (a.faceZones as unknown[]).includes(id));
    if (zones.length) out.faceZones = zones;
  }
  const raw = (Array.isArray(a.placements) ? a.placements : []) as Partial<Placement>[];
  out.placements = raw.flatMap((p) =>
    typeof p?.routine === "string" && (p.mode === "after" || p.mode === "instead") && typeof p.ref === "number"
      ? [{ routine: p.routine, mode: p.mode, ref: p.ref, note: typeof p.note === "string" ? p.note.trim() : "" }] : []);
  return out;
}
