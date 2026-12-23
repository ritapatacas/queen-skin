// The routines as designed, plus the versions the app shows: finished products are
// swapped for their substitutes (see substitution.ts).
import { EXFOLIANTS } from "./activeRules";
import type { ActiveId } from "./ingredients";
import { ALL_PRODUCTS, plainName, type Product } from "./products";
import { resolveRoutine } from "./substitution";

export type RoutineStep = { num: number; name: string; productId?: number; note?: string; alternatives?: number[] };

export type Routine = {
  title: string;
  color: string;
  textColor: string;
  steps: RoutineStep[];
  timeOfDay: string;
  note?: string;
  warning?: string;
  /** Product ids never used as a substitute here (same facts as `warning` and the step notes). */
  avoid?: number[];
  /** The same for actives, so it also covers products added later. */
  avoidActives?: ActiveId[];
};

const STRONG: ActiveId[] = [...EXFOLIANTS, "vitamin-c", "retinoid", "benzoyl-peroxide"];

export const BASE_ROUTINES: Routine[] = [
  {
    title: "Morning",
    avoidActives: ["retinoid"],
    color: "var(--morning)",
    textColor: "var(--white)",
    steps: [
      { num: 1, name: "Blooming Cleansing for Sensitive Skin", productId: 15, note: "30–60 sec, circular motions" },
      { num: 2, name: "Liftactiv B3 Serum", productId: 2, note: "wait 1 minute" },
      { num: 3, name: "Cicaplast B5 Spray", productId: 8, note: "optional — sensitive days or after an acid night" },
      { num: 4, name: "Q10", productId: 6, note: "only on the orbital bone" },
      { num: 5, name: "Vinergetic C+ Moisturizer", productId: 14, note: "best — vitamin C under SPF50 · alt: Hydrabio, or Vinopure Fluid on oily days" },
      { num: 6, name: "Lotion AM SPF50", productId: 13, note: "generously, wait 5 min" },
    ],
    timeOfDay: "manha",
  },
  {
    title: "Treatment",
    avoid: [14, 18],
    color: "var(--treatment)",
    textColor: "var(--white)",
    steps: [
      { num: 1, name: "Salicylic Cleanser", productId: 20, note: "or Blooming cleanser · alt: charcoal cleanser — now and then, it also scrubs · double cleanse if wearing makeup", alternatives: [16] },
      { num: 2, name: "Pimple Patch", productId: 19, note: "optional — on dry skin over active pimples; the serum can then be applied normally around it" },
      { num: 3, name: "Effaclar Sérum Ultra Concentré", productId: 3, note: "forehead, nose, chin, cheeks" },
      { num: 4, name: "Q10", productId: 6, note: "only on the orbital bone" },
      { num: 5, name: "Hydrabio Gel-Crème", productId: 7, note: "best after acids · alt: Vinosource Sorbet — never Vinopure or Vinergetic tonight" },
      { num: 6, name: "Effaclar A.I.", productId: 9, note: "optional — only on unpatched pimples" },
    ],
    note: "lean routine — Effaclar Sérum is already very active. Don't add extra serums.",
    timeOfDay: "noite",
  },
  {
    title: "Recovery",
    avoidActives: [...EXFOLIANTS, "retinoid", "benzoyl-peroxide"],
    avoid: [16],
    color: "var(--recovery)",
    textColor: "var(--white)",
    steps: [
      { num: 1, name: "Blooming Cleansing for Sensitive Skin", productId: 15, note: "" },
      { num: 2, name: "Liftactiv B3 Serum", productId: 2, note: "optional" },
      { num: 3, name: "Q10", productId: 6, note: "only on the orbital bone" },
      { num: 4, name: "Liftactiv Collagen Specialist", productId: 10, note: "or Blooming Skin Re-Lift" },
      { num: 5, name: "Vinergetic C+ Moisturizer", productId: 14, note: "best — no competing acids · alt: Hydrabio or Vinosource Sorbet" },
    ],
    timeOfDay: "noite",
  },
  {
    title: "Peeling",
    avoidActives: ["vitamin-c", "retinoid", "benzoyl-peroxide"],
    avoid: [2, 3, 4, 14, 16, 18, 20],
    color: "var(--peeling)",
    textColor: "var(--white)",
    steps: [
      { num: 1, name: "Blooming Cleansing for Sensitive Skin", productId: 15, note: "" },
      { num: 2, name: "Pimple Patch", productId: 19, note: "optional — covering the active pimple lets the peeling go around it instead of skipping the area" },
      { num: 3, name: "Pureté Sublime Peeling", productId: 5, note: "avoid 1 cm around the eyes, lips and nostrils" },
      { num: 4, name: "Q10", productId: 6, note: "can apply — no conflict" },
      { num: 5, name: "Cicaplast B5 Spray", productId: 8, note: "soothing post-peeling" },
      { num: 6, name: "Hydrabio Gel-Crème", productId: 7, note: "best post-peeling · alt: Vinosource Sorbet only — no Vinergetic or Vinopure" },
      { num: 7, name: "Effaclar A.I.", productId: 9, note: "optional — only on pimples the peeling didn't touch" },
    ],
    warning: "Avoid: Effaclar Sérum · Effaclar Lotion · Liftactiv B3 Serum",
    timeOfDay: "noite",
  },
  {
    title: "Blackheads",
    avoid: [3, 5, 18],
    color: "var(--blackheads)",
    textColor: "var(--white)",
    steps: [
      { num: 1, name: "Salicylic Cleanser", productId: 20, note: "or Blooming cleanser · alt: charcoal cleanser — now and then, it also scrubs", alternatives: [16] },
      { num: 2, name: "Pimple Patch", productId: 19, note: "optional — seal active pimples so the lotion can be applied normally around them" },
      { num: 3, name: "Effaclar Astringent Lotion", productId: 4, note: "nose, chin, cheeks" },
      { num: 4, name: "Liftactiv B3 Serum", productId: 2, note: "optional" },
      { num: 5, name: "Q10", productId: 6, note: "no conflict" },
      { num: 6, name: "Cicaplast B5 Spray", productId: 8, note: "optional" },
      { num: 7, name: "Vinergetic C+ Moisturizer", productId: 14, note: "best if skin is not sensitized · alt: Hydrabio or Vinosource — skip Vinopure (acid stacking)" },
      { num: 8, name: "Effaclar A.I.", productId: 9, note: "optional" },
    ],
    warning: "Avoid: Effaclar Sérum · Pureté Sublime Peeling",
    timeOfDay: "noite",
  },
  {
    title: "Pre-Makeup",
    avoidActives: [...EXFOLIANTS, "retinoid", "benzoyl-peroxide"],
    color: "var(--blackheads)",
    textColor: "var(--white)",
    steps: [
      { num: 1, name: "Hydrabio Gel-Crème", productId: 7, note: "best base · alt: Vinopure Fluid for a matte finish on oily days" },
      { num: 2, name: "Cicaplast B5 Spray", productId: 8, note: "" },
      { num: 3, name: "Q10", productId: 6, note: "only on the orbital bone" },
      { num: 4, name: "Normaderm Mattifying Mist", productId: 12, note: "t-zone only" },
      { num: 5, name: "Effaclar A.I.", productId: 9, note: "only on pimples" },
      { num: 6, name: "Makeup", note: "" },
    ],
    note: "don't add more steps — each extra layer increases the risk of pilling.",
    timeOfDay: "manha",
  },
  {
    title: "Irritated Skin",
    avoidActives: STRONG,
    avoid: [2, 3, 4, 5, 14, 16, 18],
    color: "var(--peeling-lavender)",
    textColor: "var(--white)",
    steps: [
      { num: 1, name: "Blooming Cleansing for Sensitive Skin", productId: 15, note: "" },
      { num: 2, name: "Q10", productId: 6, note: "orbital bone only" },
      { num: 3, name: "Cicaplast B5 Spray", productId: 8, note: "optional" },
      { num: 4, name: "Hydrabio Gel-Crème", productId: 7, note: "best · alt: Vinosource Sorbet — no Vinergetic or Vinopure on irritated skin" },
      { num: 5, name: "Lotion AM SPF50", productId: 13, note: "required" },
    ],
    warning: "Suspend all actives: Effaclar Sérum · Effaclar Lotion · Peeling · B3 · Vinergetic C+",
    timeOfDay: "manha",
  },
  {
    title: "Irritated Skin",
    avoidActives: STRONG,
    avoid: [2, 3, 4, 5, 14, 16, 18],
    color: "var(--peeling-lavender)",
    textColor: "var(--white)",
    steps: [
      { num: 1, name: "Blooming Cleansing for Sensitive Skin", productId: 15, note: "" },
      { num: 2, name: "Q10", productId: 6, note: "orbital bone only" },
      { num: 3, name: "Cicaplast B5 Spray", productId: 8, note: "barrier repair" },
      { num: 4, name: "Hydrabio Gel-Crème", productId: 7, note: "best · alt: Vinosource Sorbet — no Vinergetic or Vinopure on irritated skin" },
    ],
    warning: "Suspend all actives: Effaclar Sérum · Effaclar Lotion · Peeling · B3 · Vinergetic C+",
    timeOfDay: "noite",
  },
  {
    title: "Acne Breakout",
    avoidActives: STRONG,
    avoid: [4, 5, 14, 18],
    color: "var(--acne-breakout)",
    textColor: "var(--white)",
    steps: [
      { num: 1, name: "Blooming Cleansing for Sensitive Skin", productId: 15, note: "" },
      { num: 2, name: "Hydrabio Gel-Crème", productId: 7, note: "best · alt: Vinosource Sorbet — not Vinergetic or Vinopure" },
      { num: 3, name: "Cicaplast B5 Spray", productId: 8, note: "optional" },
      { num: 4, name: "Lotion AM SPF50", productId: 13, note: "required" },
    ],
    warning: "Suspend: Effaclar Lotion · Peeling · Vinergetic C+",
    timeOfDay: "manha",
  },
  {
    title: "Acne Breakout",
    avoidActives: ["vitamin-c", "retinoid"],
    avoid: [4, 5, 14, 18],
    color: "var(--acne-breakout)",
    textColor: "var(--white)",
    steps: [
      { num: 1, name: "Blooming Cleansing for Sensitive Skin", productId: 15, note: "" },
      { num: 2, name: "Pimple Patch", productId: 19, note: "on the worst lesions — the serum can then cover the rest of the zone normally" },
      { num: 3, name: "Effaclar Sérum Ultra Concentré", productId: 3, note: "" },
      { num: 4, name: "Q10", productId: 6, note: "orbital bone only" },
      { num: 5, name: "Cicaplast B5 Spray", productId: 8, note: "optional" },
      { num: 6, name: "Effaclar A.I.", productId: 9, note: "only on unpatched lesions" },
      { num: 7, name: "Hydrabio Gel-Crème", productId: 7, note: "best · alt: Vinosource Sorbet — not Vinergetic or Vinopure" },
    ],
    warning: "Suspend: Effaclar Lotion · Peeling · Vinergetic C+",
    timeOfDay: "noite",
  },
];

export const routineKey = (r: Routine) => `${r.title}|${r.timeOfDay}`;

/** The routines above plus the products placed in them from the app (Product.placements). */
export function designedRoutines(products: Product[]): Routine[] {
  return BASE_ROUTINES.map((routine) => {
    let steps = routine.steps;
    for (const p of products) {
      for (const place of p.placements ?? []) {
        if (place.routine !== routineKey(routine)) continue;
        const at = steps.findIndex((s) => s.productId === place.ref);
        if (at < 0) continue;
        if (place.mode === "after") {
          steps = [...steps.slice(0, at + 1), { num: 0, name: plainName(p), productId: p.id, note: place.note }, ...steps.slice(at + 1)];
        } else {
          const step = steps[at];
          // An alternative that ran out is not worth mentioning.
          const note = p.finished ? step.note : [step.note, `alt: ${plainName(p)}${place.note ? ` — ${place.note}` : ""}`].filter(Boolean).join(" · ");
          steps = steps.map((s, i) => (i === at ? { ...step, note, alternatives: [...(step.alternatives ?? []), p.id] } : s));
        }
      }
    }
    return steps === routine.steps ? routine : { ...routine, steps: steps.map((s, i) => ({ ...s, num: i + 1 })) };
  });
}

/** How the step notes above refer to products they suggest as alternatives. */
const NOTE_NAMES: Record<number, string> = {
  7: "Hydrabio",
  11: "Re-Lift",
  15: "Blooming cleanser",
  16: "charcoal cleanser",
  17: "Vinosource",
  18: "Vinopure",
};

/** Flags alternatives ("alt: X", "or X") that have run out, keeping the rest of the note. */
function noteWithStock(note: string | undefined, products: Product[]): string | undefined {
  if (!note) return note;
  const alternatives = note.split(" · ").filter((s) => /^(alt:|or )/.test(s)).map((s) => s.split(" — ")[0]).join(" ");
  const out = products.filter((p) => p.finished && NOTE_NAMES[p.id] && alternatives.includes(NOTE_NAMES[p.id]));
  return [note, ...out.map((p) => `${NOTE_NAMES[p.id]} is finished`)].join(" · ");
}

/** The routine to follow with what is in stock: substitutes in place, uncovered steps removed. */
export function currentRoutine(routine: Routine, products: Product[]): Routine {
  const steps = resolveRoutine(routine, products).flatMap(({ step, product, result }): RoutineStep[] => {
    if (result === "kept") return [{ ...step, note: noteWithStock(step.note, products) }];
    if (!product) return [];
    return [{ num: 0, name: plainName(product), productId: product.id, note: `replaces ${step.name}` }];
  });
  return { ...routine, steps: steps.map((s, i) => ({ ...s, num: i + 1 })) };
}

export const ROUTINES = designedRoutines(ALL_PRODUCTS).map((r) => currentRoutine(r, ALL_PRODUCTS));

const BASE_WEEK = [
  { day: "Mon", routine: "Treatment", productIds: [3], label: "Effaclar Sérum", color: "var(--treatment)" },
  { day: "Tue", routine: "Treatment", productIds: [3], label: "Effaclar Sérum", color: "var(--treatment)" },
  { day: "Wed", routine: "Peeling", productIds: [5], label: "Galénic Peeling", color: "var(--peeling-lavender)" },
  { day: "Thu", routine: "Recovery", productIds: [10, 11], label: "Collagen / Re-Lift", color: "var(--recovery)" },
  { day: "Fri", routine: "Treatment", productIds: [3], label: "Effaclar Sérum", color: "var(--treatment)" },
  { day: "Sat", routine: "Treatment", productIds: [3], label: "Effaclar Sérum", color: "var(--treatment)" },
  { day: "Sun", routine: "Blackheads", productIds: [4], label: "Effaclar Lotion", color: "var(--blackheads)" },
];

/** Weekly schedule; a night's key product follows the same substitution as its routine. */
export function currentWeek(products: Product[]) {
  return BASE_WEEK.map(({ day, routine, productIds, label, color }) => {
    if (!products.some((p) => p.finished && productIds.includes(p.id))) return { day, routine, products: [label], color };
    const base = designedRoutines(products).find((r) => r.title === routine)!;
    const hit = resolveRoutine(base, products).find((o) => o.step.productId === productIds[0]);
    return { day, routine, products: hit?.product ? [plainName(hit.product)] : [], color };
  });
}

export const weekSchedule = currentWeek(ALL_PRODUCTS);
