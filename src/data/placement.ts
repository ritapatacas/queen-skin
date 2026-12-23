// Which routines a newly added product may join, and where. The rules decide; the AI
// (api/suggest.ts) only picks among the options returned here.
import { checkPair, EXFOLIANTS } from "./activeRules";
import { CATEGORY_ORDER, type Placement, type Product } from "./products";
import { routineKey, type Routine } from "./routines";
import { resolveRoutine } from "./substitution";

export type Option = Pick<Placement, "mode" | "ref">;
export type RoutineOptions = { key: string; title: string; timeOfDay: string; options: Option[]; /** Why there are no options. */ blocked?: string };

const isSpf = (p: Product) => !!p.ingredients?.actives.includes("uv-filters");
/** Two of these in one routine make no sense, so a new one can only be an alternative. */
const ONE_PER_ROUTINE = ["Cleanser", "Exfoliant", "Peeling", "Moisturizer"];
const job = (p: Product) => (isSpf(p) ? "SPF" : p.category === "Peeling" ? "Exfoliant" : p.category);
const single = (p: Product) => isSpf(p) || ONE_PER_ROUTINE.includes(p.category);

function strongFamilies(p: Product): string[] {
  const actives = p.ingredients?.actives ?? [];
  return [
    ...(actives.some((a) => EXFOLIANTS.includes(a)) ? ["acid"] : []),
    ...actives.filter((a) => a === "vitamin-c" || a === "retinoid" || a === "benzoyl-peroxide"),
  ];
}

export function placementOptions(product: Product, routine: Routine, products: Product[]): RoutineOptions {
  const result = { key: routineKey(routine), title: routine.title, timeOfDay: routine.timeOfDay };
  const none = (blocked: string): RoutineOptions => ({ ...result, options: [], blocked });

  const banned = product.ingredients?.actives.find((a) => routine.avoidActives?.includes(a));
  if (banned) return none(`${banned.replace(/-/g, " ")} is kept out of this routine`);

  const outcomes = resolveRoutine(routine, products).filter((o) => o.step.productId !== product.id);
  const designed = (id?: number) => products.find((p) => p.id === id);
  let clash = "";
  const clashes = (skip?: number) => {
    for (const o of outcomes) {
      if (!o.product || o.step.productId === skip) continue;
      const [conflict] = checkPair(product, o.product);
      if (conflict) return `${o.step.name}: ${conflict.reason}`;
    }
    return "";
  };

  const options: Option[] = [];
  for (const { step } of outcomes) {
    const ref = designed(step.productId);
    if (!ref || job(ref) !== job(product)) continue;
    // Taking the place of a product with the same strong actives adds no clash the routine doesn't already accept.
    const sameStrength = strongFamilies(product).every((f) => strongFamilies(ref).includes(f));
    const problem = sameStrength ? "" : clashes(ref.id);
    if (problem) clash ||= problem;
    else options.push({ mode: "instead", ref: ref.id });
  }

  const taken = single(product) && outcomes.some(({ step }) => { const p = designed(step.productId); return p && job(p) === job(product); });
  if (!taken && job(product) === "Cleanser") clash ||= "this routine has no cleansing step";
  else if (!taken) {
    const problem = clashes();
    if (problem) clash ||= problem;
    // Nothing goes on after SPF.
    else for (const { step } of outcomes) {
      const ref = designed(step.productId);
      if (ref && !isSpf(ref)) options.push({ mode: "after", ref: ref.id });
    }
  }
  return options.length ? { ...result, options } : none(clash || "nothing here it could replace or follow");
}

/** A sensible starting position when nobody suggested one. */
export function defaultOption(product: Product, options: Option[], products: Product[]): Option | undefined {
  const rank = (p?: Product) => (p && isSpf(p) ? 99 : CATEGORY_ORDER.indexOf(p?.category ?? ""));
  const instead = options.find((o) => o.mode === "instead");
  if (instead) return instead;
  const before = options.filter((o) => rank(products.find((p) => p.id === o.ref)) <= rank(product));
  return before[before.length - 1] ?? options[0];
}
