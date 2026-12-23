import { describe, expect, it } from "vitest";
import { checkPair } from "./activeRules";
import { detectActives, missingFromList, tidyInci, type ActiveId } from "./ingredients";
import { placementOptions } from "./placement";
import { ALL_PRODUCTS, type Placement, type Product } from "./products";
import { BASE_ROUTINES, currentRoutine, designedRoutines, routineKey } from "./routines";

const stocked = ALL_PRODUCTS.map((p): Product => ({ ...p, finished: false, replacedBy: undefined }));
const added = (category: string, actives: ActiveId[], placements: Placement[] = []): Product => ({
  ...stocked[0], id: 100, name: "*New* Thing", category, placements, ingredients: { actives, inci: "x", status: "web-complete" },
});
const routine = (key: string) => BASE_ROUTINES.find((r) => routineKey(r) === key)!;
const options = (p: Product, key: string) => placementOptions(p, routine(key), stocked);

describe("detectActives", () => {
  it("agrees with the lists checked by hand", () => {
    const acids = (a: string[]) => a.some((x) => x === "salicylic-acid" || x === "exfoliating-acid");
    // 16: salicylic acid is low on the list, but the pack is sold on it, so it counts.
    for (const p of ALL_PRODUCTS.filter((x) => x.id < 20 && x.id !== 16 && x.ingredients?.inci)) {
      const { actives } = detectActives(p.ingredients!.inci!);
      expect([p.name, acids(actives), actives.includes("vitamin-c")]).toEqual([p.name, acids(p.ingredients!.actives), p.ingredients!.actives.includes("vitamin-c")]);
    }
  });

  it("does not take a preservative for an exfoliant", () => {
    // Hydrabio Gel-Crème: the moisturizer recommended after acids.
    const out = detectActives("Aqua/Water/Eau, Glycerin, Niacinamide, Carbomer, Pentylene Glycol, Salicylic Acid, Sodium Hydroxide");
    expect(out).toEqual({ actives: ["niacinamide"], trace: ["Salicylic Acid"] });
  });

  it("finds retinoids at any position, and UV filters but not pigments", () => {
    expect(detectActives("Water, Phenoxyethanol, Retinol").actives).toEqual(["retinoid"]);
    expect(detectActives("Water, Homosalate").actives).toEqual(["uv-filters"]);
    expect(detectActives("Water, Phenoxyethanol, Ci 77891 (Titanium Dioxide)").actives).toEqual([]);
  });
});

describe("compatibility notes", () => {
  const pair = (a: number, b: number) => checkPair(stocked.find((p) => p.id === a)!, stocked.find((p) => p.id === b)!);
  it("agree with the routines on spot care and the eye cream", () => {
    for (const acid of [3, 4, 5]) for (const other of [6, 9]) expect([acid, other, pair(acid, other)]).toEqual([acid, other, []]);
    expect(pair(19, 9)).toHaveLength(1);
    expect(pair(20, 5)).toHaveLength(1);
  });
});

describe("product names", () => {
  const list = "Water, Glycerin, Sodium Hyaluronate, Sodium Benzoate, Salicylic Acid";
  it("count an acid the product is named after, wherever it is listed", () => {
    expect(detectActives(list, "*Salicylic* Cleanser").actives).toContain("salicylic-acid");
    expect(detectActives(list, "Gentle Cleanser").actives).not.toContain("salicylic-acid");
  });
  it("reveal the list of another product", () => {
    expect(missingFromList("Retinol 0.3% Serum", list)).toEqual(["retinoid"]);
    expect(missingFromList("Salicylic Cleanser", list)).toEqual([]);
  });
  it("puts broken words back together", () => {
    expect(tidyInci("SODIUM CITR ATE, SAL ICYLIC ACID, NEW THING", ["Water, Sodium Citrate"])).toBe("Sodium Citrate, Salicylic Acid, NEW THING");
  });
});

describe("placement of a new product", () => {
  it("never offers a second acid, whatever the category", () => {
    const acid = added("Serum", ["salicylic-acid", "exfoliating-acid", "niacinamide"]);
    for (const key of ["Treatment|noite", "Peeling|noite", "Recovery|noite", "Irritated Skin|noite", "Morning|manha"]) {
      for (const o of options(acid, key).options) expect([key, o.mode]).toEqual([key, "instead"]);
    }
    expect(options(acid, "Treatment|noite").options).toEqual([{ mode: "instead", ref: 3 }]);
    expect(options(acid, "Irritated Skin|noite").blocked).toBeTruthy();
    expect(options(acid, "Peeling|noite").blocked).toBeTruthy();
  });

  it("offers added steps only where nothing clashes", () => {
    for (const actives of [["retinoid"], ["vitamin-c"], ["exfoliating-acid"], ["benzoyl-peroxide"], ["niacinamide"]] as ActiveId[][]) {
      const p = added("Serum", actives);
      for (const r of BASE_ROUTINES) {
        if (!placementOptions(p, r, stocked).options.some((o) => o.mode === "after")) continue;
        for (const s of r.steps) if (s.productId) expect(checkPair(p, stocked.find((x) => x.id === s.productId)!)).toEqual([]);
      }
    }
  });

  it("makes a cleanser or moisturizer an alternative, and puts nothing after SPF", () => {
    expect(options(added("Moisturizer", []), "Morning|manha").options).toEqual([{ mode: "instead", ref: 14 }]);
    expect(options(added("Moisturizer", ["uv-filters"]), "Morning|manha").options).toEqual([{ mode: "instead", ref: 13 }]);
    expect(options(added("Serum", ["niacinamide"]), "Morning|manha").options).not.toContainEqual({ mode: "after", ref: 13 });
  });

  it("does not add a cleanser where there is no cleansing step", () => {
    expect(options(added("Cleanser", []), "Pre-Makeup|manha")).toMatchObject({ options: [], blocked: "this routine has no cleansing step" });
  });

  it("shows up in the routines, and steps in when the other one runs out", () => {
    const key = "Treatment|noite";
    const list = [...stocked, added("Serum", [], [{ routine: key, mode: "after", ref: 20, note: "two drops" }])];
    const steps = designedRoutines(list).find((r) => routineKey(r) === key)!.steps;
    expect(steps[1]).toMatchObject({ num: 2, name: "New Thing", productId: 100, note: "two drops" });
    expect(steps.map((s) => s.num)).toEqual(steps.map((_, i) => i + 1));

    const alt = [...stocked, added("Serum", ["salicylic-acid"], [{ routine: key, mode: "instead", ref: 3, note: "" }])];
    const base = designedRoutines(alt).find((r) => routineKey(r) === key)!;
    expect(base.steps[2].note).toContain("alt: New Thing");
    // The cleanser has salicylic acid too, but the serum it replaces clashed with it just the same.
    const out = (ids: number[]) => currentRoutine(base, alt.map((p) => (ids.includes(p.id) ? { ...p, finished: true } : p))).steps.map((s) => s.productId);
    expect(out([3])).toContain(100);
    expect(out([])).not.toContain(100);
  });
});
