import { describe, expect, it } from "vitest";
import { ALL_PRODUCTS, type Product } from "./products";
import { BASE_ROUTINES, currentRoutine, currentWeek } from "./routines";
import { changesFor, resolveRoutine } from "./substitution";

const stocked = ALL_PRODUCTS.map((p): Product => ({ ...p, finished: false, replacedBy: undefined }));
const finish = (changes: Record<number, number | null | undefined>, from = stocked) =>
  from.map((p) => (p.id in changes ? { ...p, finished: true, replacedBy: changes[p.id] } : p));
const routine = (title: string, time = "noite") => BASE_ROUTINES.find((r) => r.title === title && r.timeOfDay === time)!;
const ids = (title: string, products: Product[], time?: string) =>
  currentRoutine(routine(title, time), products).steps.map((s) => s.productId);

describe("substitution", () => {
  it("leaves routines alone when nothing is finished", () => {
    for (const r of BASE_ROUTINES) expect(currentRoutine(r, stocked)).toEqual(r);
  });

  it("never leaves a finished product in any routine, nor adds one the routine avoids", () => {
    for (const p of stocked) {
      const next = finish({ [p.id]: undefined });
      for (const r of BASE_ROUTINES) {
        const before = r.steps.map((s) => s.productId);
        const after = currentRoutine(r, next).steps;
        expect(after.some((s) => s.productId === p.id)).toBe(false);
        expect(after.map((s) => s.num)).toEqual(after.map((_, i) => i + 1));
        for (const s of after) if (!before.includes(s.productId)) expect(r.avoid ?? []).not.toContain(s.productId);
      }
    }
  });

  it("swaps in place and says what was replaced", () => {
    const steps = currentRoutine(routine("Treatment"), finish({ 7: undefined })).steps;
    expect(steps[4]).toMatchObject({ num: 5, productId: 17, note: "replaces Hydrabio Gel-Crème" });
  });

  it("uses the chosen product, except where it clashes", () => {
    const next = finish({ 7: 14 });
    expect(ids("Pre-Makeup", next, "manha")).toContain(14);
    expect(ids("Treatment", next)).toContain(17);
    expect(ids("Treatment", next)).not.toContain(14);
  });

  it("prefers the approved alternative, even where its acid clashes as the original's did", () => {
    for (const title of ["Treatment", "Blackheads"]) {
      expect(ids(title, stocked)[0]).toBe(20);
      for (const chosen of [undefined, 16]) expect(ids(title, finish({ 20: chosen }))[0]).toBe(16);
      expect(ids(title, finish({ 20: undefined, 16: undefined }))[0]).toBe(15);
    }
    for (const title of ["Peeling", "Recovery"]) expect(ids(title, finish({ 15: 20 }))).not.toContain(20);
  });

  it("keeps glycolic acid out of Recovery, and B3 Serum and vitamin C off Blackheads nights", () => {
    expect(ids("Recovery", stocked)).toEqual([15, 6, 10, 14]);
    expect(ids("Blackheads", stocked)).toEqual([20, 19, 4, 6, 8, 17, 9]);
    expect(ids("Recovery", finish({ 10: 2 }))).not.toContain(2);
    expect(ids("Blackheads", finish({ 17: 14 }))).toContain(7);
  });

  it("never swaps SPF for a plain moisturizer", () => {
    expect(ids("Morning", finish({ 13: undefined }), "manha")).toEqual([15, 2, 8, 6, 14]);
  });

  it("leaves the step out when asked, or when the pick is already in the routine", () => {
    expect(ids("Treatment", finish({ 7: null }))).toEqual([20, 19, 3, 6, 9]);
    const covered = resolveRoutine(routine("Recovery"), finish({ 10: 6 })).find((o) => o.step.productId === 10);
    expect(covered?.result).toBe("covered");
  });

  it("follows a chain of finished products and survives a loop", () => {
    expect(ids("Treatment", finish({ 7: 17, 17: undefined }))).not.toContain(17);
    expect(ids("Morning", finish({ 14: 17, 17: 7 }), "manha")).toContain(7);
    expect(() => ids("Morning", finish({ 14: 7, 7: 14 }), "manha")).not.toThrow();
  });

  it("reports routines where the product is itself a substitute", () => {
    const now = finish({ 14: 7 });
    const changes = changesFor(7, BASE_ROUTINES, now, finish({ 7: undefined }, now));
    expect(changes.some((c) => c.routine.title === "Morning" && c.outcome.product?.id === 17)).toBe(true);
  });

  it("flags finished alternatives in notes and updates the week", () => {
    expect(currentRoutine(routine("Recovery"), finish({ 11: undefined })).steps[2].note).toContain("Re-Lift is finished");
    expect(currentWeek(finish({ 10: undefined }))[3].products).toEqual(["Re-Lift with Collagen"]);
  });
});

describe("products.json", () => {
  it("has unique ids and a finished flag on every product", () => {
    expect(new Set(ALL_PRODUCTS.map((p) => p.id)).size).toBe(ALL_PRODUCTS.length);
    expect(ALL_PRODUCTS.every((p) => typeof p.finished === "boolean")).toBe(true);
  });
});
