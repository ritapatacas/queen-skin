import { describe, expect, it } from "vitest";
import { ALL_PRODUCTS, withoutFinished } from "./products";

describe("withoutFinished", () => {
  it("drops steps with finished products and renumbers", () => {
    const steps = [
      { num: 1, name: "A", productId: 1 },
      { num: 2, name: "B", productId: 2 },
      { num: 3, name: "C", productId: 3 },
    ];
    expect(withoutFinished(steps, new Set([2]))).toEqual([
      { num: 1, name: "A", productId: 1 },
      { num: 2, name: "C", productId: 3 },
    ]);
  });
});

describe("products.json", () => {
  it("has unique ids and a finished flag on every product", () => {
    expect(new Set(ALL_PRODUCTS.map((p) => p.id)).size).toBe(ALL_PRODUCTS.length);
    expect(ALL_PRODUCTS.every((p) => typeof p.finished === "boolean")).toBe(true);
  });
});
