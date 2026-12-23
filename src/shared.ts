// Used by both the app and the manage page.
import { useEffect, useState } from "react";
import { ALL_PRODUCTS, byCategory } from "./data/products";

/** Products in stock, in shelf order. */
export const products = ALL_PRODUCTS.filter((p) => !p.finished).sort(byCategory);

export const cardColors = ["var(--morning)", "var(--recovery)", "var(--peeling-lavender)", "var(--treatment)", "var(--blackheads)", "var(--pre-makeup)", "var(--irritated)", "var(--acne)", "var(--accent)", "var(--peeling)", "var(--acne-breakout)"];

/** Colours that can be chosen for a product. */
export const productColors = [...cardColors, "var(--shadow-grey)"];

export function getProductColor(product: { id: number }) {
  const chosen = ALL_PRODUCTS.find((p) => p.id === product.id)?.color;
  if (chosen) return chosen;
  if (product.id === 10) return "var(--shadow-grey)";
  const index = products.findIndex(p => p.id === product.id);
  return cardColors[index % cardColors.length];
}

export function useIsMobile() {
  const [isMobile, setIsMobile] = useState(() => window.matchMedia("(max-width: 767px)").matches);
  useEffect(() => {
    const mql = window.matchMedia("(max-width: 767px)");
    setIsMobile(mql.matches);
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mql.addEventListener("change", handler);
    return () => mql.removeEventListener("change", handler);
  }, []);
  return isMobile;
}
