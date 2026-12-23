import { describe, expect, it } from "vitest";
import { ALL_PRODUCTS } from "../data/products";
import { compatibilityContext } from "./compatibility";

const stock = ALL_PRODUCTS.map((p) => ({ ...p, ingredients: p.ingredients }));
const answer = (text: string) => compatibilityContext(text, stock).split("### Direct answer")[1] ?? "";

describe("compatibility briefing for the chat", () => {
  it("knows the ingredients", () => {
    expect(compatibilityContext("posso usar o charcoal?", stock)).toContain("actives: salicylic-acid");
  });

  it("finds clashes that only the ingredients reveal", () => {
    expect(answer("charcoal com salicylic cleanser?")).toContain("CONFLICT");
    expect(answer("salicylic com peeling?")).toContain("CONFLICT");
  });

  it("does not forbid what a routine asks for", () => {
    expect(answer("salicylic com effaclar serum?")).toContain("OK WITH CARE");
    expect(answer("q10 com effaclar serum?")).toContain("no known conflict");
  });

  it("keeps explicit notes as bans", () => {
    expect(answer("effaclar lotion com effaclar serum?")).toContain("CONFLICT");
  });
});
