import { describe, expect, it } from "vitest";
import { ALL_PRODUCTS } from "../data/products";
import { BASE_ROUTINES } from "../data/routines";
import { applyEdit, changedProducts, describe as describeEdit, formatName, outImpact, parseName, rebase, rebaseEdits, routineCount, startEdits, undoEdit, withStock } from "./edits";

const base = ALL_PRODUCTS.slice(0, 3).map((p) => withStock(p, "in"));
const [a, b, c] = base;
const added = { ...a, id: 100, name: "New" };

describe("manage edits", () => {
  it("going back to the original state is not a change", () => {
    expect(changedProducts(base, [withStock(withStock(a, "low"), "in"), b, c])).toEqual([]);
    expect(changedProducts(base, [withStock(a, "low"), b, c]).map((p) => p.id)).toEqual([a.id]);
  });

  it("keeps both my edits and newer saved ones", () => {
    const latest = [a, withStock(b, "low"), c];
    const out = rebase(base, [withStock(a, "finished"), b, c], latest);
    expect(out.map((p) => [p.finished, !!p.runningLow])).toEqual([[true, false], [false, true], [false, false]]);
  });

  it("renumbers a new product whose id was taken, and what points to it", () => {
    const latest = [...base, { ...b, id: 100, name: "Someone else's" }];
    const out = rebase(base, [withStock(a, "finished", 100), b, c, added], latest);
    expect(out.find((p) => p.name === "New")?.id).toBe(101);
    expect(out[0].replacedBy).toBe(101);
    expect(out).toHaveLength(5);
  });
});

describe("routine count", () => {
  it("counts routines, in stock or not", () => {
    expect(routineCount(6, ALL_PRODUCTS)).toBe(9);
    expect(routineCount(20, ALL_PRODUCTS)).toBe(2);
    expect(routineCount(16, ALL_PRODUCTS)).toBe(0); // only an alternative
    expect(routineCount(17, ALL_PRODUCTS)).toBe(0);
    expect(routineCount(999, ALL_PRODUCTS)).toBe(0);
  });

  it("says what being out does to those routines", () => {
    const stocked = ALL_PRODUCTS.map((p) => withStock(p, "in"));
    for (const p of stocked) {
      const { replaced, skipped } = outImpact(p.id, stocked);
      expect(replaced + skipped).toBe(BASE_ROUTINES.filter((r) => r.steps.some((s) => s.productId === p.id)).length);
    }
    const out = stocked.map((p) => (p.id === 6 ? withStock(p, "finished") : p));
    expect(describeEdit({ kind: "out", id: 6 }, out)).toEqual({ title: "q10 is out", sub: "skipped in 9 routines" });
    expect(describeEdit({ kind: "back", id: 6 }, stocked).sub).toBe("back in 9 routines");
  });
});

describe("product colour", () => {
  it("is an edit, and survives a stock change", () => {
    const coloured = { ...a, color: "var(--accent)" };
    expect(changedProducts(base, [coloured, b, c]).map((p) => p.id)).toEqual([a.id]);
    expect(withStock(withStock(coloured, "finished"), "in").color).toBe("var(--accent)");
  });
});

describe("name emphasis", () => {
  it("survives the round trip for every product", () => {
    for (const p of ALL_PRODUCTS) expect(formatName(parseName(p.name))).toBe(p.name);
  });

  it("groups neighbouring words and drops stray asterisks", () => {
    expect(formatName([{ text: "A", big: true }, { text: "B", big: true }, { text: "C", big: false }])).toBe("*A B* C");
    expect(formatName(parseName("  Gel*  Crème "))).toBe("Gel Crème");
    expect(parseName("")).toEqual([]);
  });
});

describe("undo", () => {
  const out = [withStock(a, "finished"), b, c];
  const both = [withStock(a, "finished"), withStock(b, "finished"), c];
  const one = applyEdit(startEdits(base), out, { kind: "out", id: a.id });

  it("takes back one edit at a time", () => {
    const two = applyEdit(one, both, { kind: "out", id: b.id });
    expect(undoEdit(two).list).toEqual(out);
    expect(undoEdit(undoEdit(two))).toEqual(startEdits(base));
    expect(undoEdit(startEdits(base))).toEqual(startEdits(base));
  });

  it("takes back an added product", () => {
    expect(undoEdit(applyEdit(one, [...out, added], { kind: "add", id: 100 })).list).toEqual(out);
  });

  it("ignores edits that change nothing, and forgets steps once back to the saved list", () => {
    expect(applyEdit(one, [...out], { kind: "edit", id: a.id })).toBe(one);
    expect(applyEdit(one, base, { kind: "back", id: a.id }).past).toEqual([]);
  });

  it("keeps what others saved when undoing after a refresh", () => {
    const latest = [a, b, withStock(c, "low")];
    const undone = undoEdit(rebaseEdits(applyEdit(one, both, { kind: "out", id: b.id }), latest));
    expect(undone.list).toEqual([withStock(a, "finished"), b, withStock(c, "low")]);
  });
});
