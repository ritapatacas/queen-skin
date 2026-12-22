import { describe, expect, it } from "vitest";
import { ALL_PRODUCTS } from "../data/products";
import { changedProducts, rebase, withStock } from "./edits";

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
