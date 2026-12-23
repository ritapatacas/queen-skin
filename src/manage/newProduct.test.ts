import { describe, expect, it } from "vitest";
import { parseProduct, parseSearch } from "../../api/lookup";
import { ALL_PRODUCTS, type Product } from "../data/products";
import { contentBox, cutOut, layouts } from "./photo";
import { allowedPlacements, readSuggestion, suggestionRequest } from "./suggestion";

describe("inkeedecoder pages", () => {
  it("reads search results", () => {
    const html = `<a href="/products/create" class="x">Add</a>
      <a href="/products/caudalie-vinopure-stop-boutons" class="klavika simpletextlistitem">Caudalie Vinopure &amp; Stop</a>`;
    expect(parseSearch(html)).toEqual([{ slug: "caudalie-vinopure-stop-boutons", name: "Caudalie Vinopure & Stop" }]);
  });

  it("reads the ingredients overview only, and refuses photos from elsewhere", () => {
    const page = (img: string) => `<div id="product-main-image"><picture><img src="${img}" alt=""></picture></div>
      <span id="product-brand-title"><a href="/b">Garnier</a></span><span id="product-title">Pure  Active</span>
      <div id="showmore-section-ingredlist-short"><a href="/ingredients/water" class="ingred-link black">Aqua/\u200bWater</a>,
      <a href="/ingredients/glycerin" class="ingred-link black">Glycerin</a></div>
      <h2>Highlights</h2><a class="ingred-link">Other</a>`;
    const ok = "https://incidecoder-content.storage.googleapis.com/a.jpeg";
    expect(parseProduct(page(ok))).toEqual({ name: "Pure Active", brand: "Garnier", inci: "Aqua/Water, Glycerin", image: ok });
    expect(parseProduct(page("https://evil.example/a.jpeg"))?.image).toBe("");
    expect(parseProduct("<html></html>")).toBeNull();
  });
});

describe("photo", () => {
  /** 9×9 white with a black 5×5 ring whose middle is white. */
  const picture = () => {
    const px = new Uint8ClampedArray(9 * 9 * 4).fill(255);
    for (let y = 2; y < 7; y++) for (let x = 2; x < 7; x++) if (x === 2 || x === 6 || y === 2 || y === 6) px.set([0, 0, 0, 255], (y * 9 + x) * 4);
    return px;
  };
  it("removes the background but not the white inside the product", () => {
    const px = picture();
    expect(cutOut(px, 9, 9)).toBe(true);
    expect(px[3]).toBe(0);
    expect(px[(4 * 9 + 4) * 4 + 3]).toBe(255);
    expect(contentBox(px, 9, 9)).toEqual({ x: 2, y: 2, w: 5, h: 5 });
  });
  it("says so when the background is not plain", () => {
    const px = picture();
    px.set([0, 0, 0], 0);
    px.set([0, 90, 200], 8 * 4);
    expect(cutOut(px, 9, 9)).toBe(false);
  });
  it("uses the sizes of the existing photos", () => {
    const tall = layouts({ x: 0, y: 0, w: 100, h: 366 });
    expect(tall.square).toMatchObject({ width: 500, height: 500, y: 79, h: 366 });
    expect(tall.cropped).toMatchObject({ width: 170, height: 425, w: 100, h: 366 });
    expect(layouts({ x: 0, y: 0, w: 200, h: 150 }).cropped).toMatchObject({ width: 300, height: 230 });
  });
});

describe("suggestions", () => {
  const stocked = ALL_PRODUCTS.map((p): Product => ({ ...p, finished: false }));
  const acid: Product = { ...stocked[0], id: 0, name: "Acid Gel", category: "Serum", ingredients: { actives: ["salicylic-acid"], inci: "Water", status: "web-complete" } };

  it("ignores what is not valid", () => {
    const s = readSuggestion({ category: "Potion", priority: "essencial", faceZones: ["nose", "feet"], tips: " ok ", placements: [{ routine: "x" }, null] });
    expect(s).toEqual({ priority: "essencial", faceZones: ["nose"], tips: "ok", placements: [] });
    expect(readSuggestion("nonsense")).toEqual({ placements: [] });
  });

  it("drops a clash even if the model insists", () => {
    const bad = ["Peeling|noite", "Irritated Skin|noite", "Nope"].map((routine) => ({ routine, mode: "after" as const, ref: 15, note: "" }));
    expect(allowedPlacements(acid, bad, stocked)).toEqual([]);
    const moved = allowedPlacements(acid, [{ routine: "Treatment|noite", mode: "after", ref: 3, note: "n" }], stocked);
    expect(moved).toEqual([{ routine: "Treatment|noite", mode: "instead", ref: 3, note: "n" }]);
  });

  it("only sends positions the rules allow", () => {
    const keys = suggestionRequest(acid, stocked).routines.map((r) => r.key);
    expect(keys).toContain("Treatment|noite");
    expect(keys).not.toContain("Irritated Skin|noite");
    expect(JSON.stringify(suggestionRequest(acid, stocked)).length).toBeLessThan(40_000);
  });
});
