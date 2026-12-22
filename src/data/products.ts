// Product catalogue. The data lives in products.json so the manage page
// (src/manage/ManagePage.tsx → api/products.ts) can edit it by committing to GitHub.
import data from "./products.json";

export type Product = {
  id: number;
  name: string;
  brand: string;
  category: string;
  url: string;
  image: string;
  function: string;
  faceZones: string[];
  frequency: string;
  application: string;
  applicationTime: string;
  tips: string;
  avoids: string;
  priority: string;
  /** Ran out: hidden from the product list and chat, and substituted in the routines. */
  finished: boolean;
  /** Almost out: still used, flagged in the routines and on the manage page. */
  runningLow?: boolean;
  /**
   * What takes over once finished: a product id, `null` to leave its steps out,
   * or absent to use the best match for each routine (see substitution.ts).
   */
  replacedBy?: number | null;
};

export const ALL_PRODUCTS: Product[] = data as Product[];

export const CATEGORY_ORDER = [
  "Cleanser",
  "Exfoliant",
  "Peeling",
  "Serum",
  "Repair",
  "Anti-Aging",
  "Moisturizer",
  "Mattifying Mist",
];

const categoryRank = (p: { category: string }) => CATEGORY_ORDER.indexOf(p.category) + 1 || 999;
/** Sorts products by CATEGORY_ORDER; unknown categories go last. */
export const byCategory = (a: Product, b: Product) => categoryRank(a) - categoryRank(b);

/** Product name without the *emphasis* markers. */
export const plainName = (p: { name: string }) => p.name.replace(/\*/g, "");

const NO_IMAGE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1' height='1'/%3E";

export function productImage(kind: "square" | "cropped", p: { image: string }): string {
  return p.image ? `${import.meta.env.BASE_URL}products/${kind}/${p.image}` : NO_IMAGE;
}
