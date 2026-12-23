import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ALL_PRODUCTS, imageFileName } from "./products";

const dir = "public/products";
const sizeOf = (file: string) => { const b = readFileSync(file); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const slug = (s: string) => imageFileName(s, "", []).slice(0, -4);

describe("product images", () => {
  it("are named brand-product and exist in both sizes", () => {
    for (const p of ALL_PRODUCTS) {
      if (!p.image) continue;
      expect(p.image).toMatch(/^[a-z0-9-]+\.png$/);
      expect(p.image.startsWith(`${slug(p.brand)}-`), p.image).toBe(true);
      for (const kind of ["square", "cropped"]) expect(existsSync(`${dir}/${kind}/${p.image}`), `${kind}/${p.image}`).toBe(true);
    }
  });

  it("have the expected sizes", () => {
    for (const f of readdirSync(`${dir}/square`).filter((x) => x.endsWith(".png"))) expect([f, ...sizeOf(`${dir}/square/${f}`)]).toEqual([f, 500, 500]);
    for (const f of readdirSync(`${dir}/cropped`).filter((x) => x.endsWith(".png"))) {
      const [w, h] = sizeOf(`${dir}/cropped/${f}`);
      expect((w === 170 && h === 425) || w > h, `${f} ${w}×${h}`).toBe(true);
    }
  });

  it("get a free name", () => {
    expect(imageFileName("Galénic", "Pureté Sublime", [])).toBe("galenic-purete-sublime.png");
    expect(imageFileName("Vichy", "Vichy Mist", ["vichy-mist.png"])).toBe("vichy-mist-2.png");
  });
});
