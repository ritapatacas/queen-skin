// Decides what takes the place of a finished product, routine by routine.
// The same pick can be right in one routine and wrong in another (vitamin C is fine
// in the morning, not on acid nights), so every candidate is checked in context.
import { checkPair } from "./activeRules";
import type { Product } from "./products";
import type { Routine, RoutineStep } from "./routines";

/**
 * Products that do the same job, in order of preference. Categories are too broad:
 * SPF is filed under "Moisturizer", and "Repair" mixes a face spray with spot care.
 */
const SAME_JOB: number[][] = [
  [15, 20, 16], // cleansers
  [7, 17, 14, 18], // moisturizers, gentlest first
  [10, 11], // collagen
  [19, 9], // spot care
];

export type StepOutcome = {
  step: RoutineStep;
  /** Product to use, or null when the step is left out (or never had a product). */
  product: Product | null;
  /** covered = the chosen product is already in this routine; none = nothing safe to use. */
  result: "kept" | "replaced" | "covered" | "none";
};

export function similarProducts(id: number, products: Product[]): Product[] {
  const group = SAME_JOB.find((g) => g.includes(id)) ?? [];
  return group.filter((x) => x !== id).flatMap((x) => products.find((p) => p.id === x && !p.finished) ?? []);
}

export const ingredientsKnown = (p: Product) => p.ingredients !== undefined;

/** Follows replacedBy through products that have finished too. */
function chosenFor(product: Product, products: Product[]): Product | null | undefined {
  const seen = new Set<number>();
  let current = product;
  while (current.finished) {
    if (seen.has(current.id)) return undefined;
    seen.add(current.id);
    if (current.replacedBy == null) return current.replacedBy;
    const next = products.find((p) => p.id === current.replacedBy);
    if (!next) return undefined;
    current = next;
  }
  return current;
}

export function resolveRoutine(routine: Routine, products: Product[]): StepOutcome[] {
  const find = (id?: number) => products.find((p) => p.id === id);
  const inUse = new Set(routine.steps.flatMap((s) => (find(s.productId)?.finished === false ? [s.productId!] : [])));
  /** An alternative approved for the step may clash where the product it replaces already did. */
  const fits = (p: Product, accepted?: Product) =>
    !inUse.has(p.id) && !routine.avoid?.includes(p.id) && !p.ingredients?.actives.some((a) => routine.avoidActives?.includes(a)) &&
    [...inUse].every((id) => {
      const other = find(id)!;
      return checkPair(p, other).length === 0 || (accepted !== undefined && checkPair(accepted, other).length > 0);
    });

  return routine.steps.map((step): StepOutcome => {
    const original = find(step.productId);
    if (!original?.finished) return { step, product: original ?? null, result: "kept" };

    const chosen = chosenFor(original, products);
    if (chosen === null) return { step, product: null, result: "none" };
    if (chosen && inUse.has(chosen.id)) return { step, product: null, result: "covered" };

    const alternatives = (step.alternatives ?? []).flatMap((id) => products.find((p) => p.id === id && !p.finished) ?? []);
    const product = [...(chosen ? [chosen] : []), ...alternatives, ...similarProducts(original.id, products)]
      .find((p) => fits(p, step.alternatives?.includes(p.id) ? original : undefined));
    if (!product) return { step, product: null, result: "none" };
    inUse.add(product.id);
    return { step, product, result: "replaced" };
  });
}

export type RoutineChange = { routine: Routine; outcome: StepOutcome };

/** Every routine step currently done with `id`, and what happens to it in `next`. */
export function changesFor(id: number, routines: Routine[], now: Product[], next: Product[]): RoutineChange[] {
  return routines.flatMap((routine) => {
    const after = resolveRoutine(routine, next);
    return resolveRoutine(routine, now).flatMap((before, i) =>
      before.product?.id === id ? [{ routine, outcome: after[i] }] : [],
    );
  });
}
