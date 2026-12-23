// Compatibility rules, applied to the ingredients in products.json.
//
// Two layers: (1) family rules between active ingredients, (2) explicit product
// pairs the user already wrote down as `avoids` in App.tsx — those are
// authoritative for her skin and are checked first.

import type { ActiveId } from "./ingredients";
import type { Product } from "./products";

export type Conflict = { reason: string; source: "product-note" | "active-rule" };

/** Product pairs taken from the `avoids` notes in App.tsx (ids as in that file). */
const PRODUCT_PAIR_RULES: { ids: [number, number]; reason: string }[] = [
  { ids: [4, 3], reason: "Effaclar Lotion and Effaclar Sérum: do not combine." },
  { ids: [4, 5], reason: "Effaclar Lotion and Galénic Peeling: do not combine." },
  { ids: [5, 3], reason: "Galénic Peeling and Effaclar Sérum: not in the same routine / night." },
  { ids: [2, 5], reason: "Liftactiv B3 Serum and Galénic Peeling: not in the same routine." },
  { ids: [2, 4], reason: "Liftactiv B3 Serum and Effaclar Lotion: not in the same routine." },
  { ids: [6, 3], reason: "Q10 Eye Cream and Effaclar Sérum: not in the same routine (eye area)." },
  { ids: [6, 4], reason: "Q10 Eye Cream and Effaclar Lotion: not in the same routine (eye area)." },
  { ids: [6, 5], reason: "Q10 Eye Cream and Galénic Peeling: not in the same routine (eye area)." },
  { ids: [10, 3], reason: "Liftactiv Collagen Specialist and Effaclar Sérum: avoid in the same routine." },
  { ids: [10, 5], reason: "Liftactiv Collagen Specialist and Galénic Peeling: avoid in the same routine." },
  { ids: [11, 3], reason: "Re-Lift with Collagen and Effaclar Sérum: avoid in the same routine." },
  { ids: [11, 5], reason: "Re-Lift with Collagen and Galénic Peeling: avoid in the same routine." },
  { ids: [14, 5], reason: "Vinergetic C+ and Galénic Peeling: do not use on peeling night." },
  { ids: [14, 3], reason: "Vinergetic C+ and Effaclar Sérum: not recommended on sensitive skin." },
  { ids: [18, 5], reason: "Vino-pure Mattifying Fluid and Galénic Peeling: do not use on peeling night." },
  { ids: [18, 3], reason: "Vino-pure Mattifying Fluid and Effaclar Sérum: not on the same night." },
  { ids: [18, 4], reason: "Vino-pure Mattifying Fluid and Effaclar Lotion: not on the same night." },
  { ids: [16, 5], reason: "Pure Active Charcoal Cleanser and Galénic Peeling: not on peeling night (use the Blooming cleanser)." },
  { ids: [19, 9], reason: "Pimple Patch and Effaclar A.I.: not together on the same spot." },
];

export const EXFOLIANTS: ActiveId[] = ["salicylic-acid", "exfoliating-acid"];

/** Generic family rules, used for products without an explicit pair note. */
const ACTIVE_RULES: { a: ActiveId[]; b: ActiveId[]; reason: string }[] = [
  { a: EXFOLIANTS, b: EXFOLIANTS, reason: "Two exfoliating acids in the same routine can irritate (she reacts badly to stacking them)." },
  { a: ["vitamin-c"], b: EXFOLIANTS, reason: "Vitamin C with exfoliating acids is avoided in her routine (irritation risk)." },
  { a: ["retinoid"], b: EXFOLIANTS, reason: "A retinoid with exfoliating acids is too irritating for sensitive skin." },
  { a: ["retinoid"], b: ["retinoid"], reason: "Two retinoids in the same routine can irritate." },
  { a: ["benzoyl-peroxide"], b: ["retinoid", "vitamin-c", ...EXFOLIANTS], reason: "Benzoyl peroxide dries the skin and is kept apart from acids, retinoids and vitamin C." },
];

type Ref = Pick<Product, "id" | "ingredients">;

/** Returns why two products should not share a routine; empty array = nothing known against it. */
export function checkPair(a: Ref, b: Ref): Conflict[] {
  const idA = a.id, idB = b.id;
  if (idA === idB) return [];
  const out: Conflict[] = [];

  for (const r of PRODUCT_PAIR_RULES) {
    if ((r.ids[0] === idA && r.ids[1] === idB) || (r.ids[0] === idB && r.ids[1] === idA)) {
      out.push({ reason: r.reason, source: "product-note" });
    }
  }

  const A = a.ingredients?.actives ?? [];
  const B = b.ingredients?.actives ?? [];
  for (const r of ACTIVE_RULES) {
    const hit = (A.some((x) => r.a.includes(x)) && B.some((x) => r.b.includes(x))) ||
      (B.some((x) => r.a.includes(x)) && A.some((x) => r.b.includes(x)));
    if (hit && !out.some((c) => c.source === "product-note")) out.push({ reason: r.reason, source: "active-rule" });
  }
  return out;
}
