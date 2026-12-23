// Product catalogue. The data lives in products.json so the manage page
// (src/manage/ManagePage.tsx → api/products.ts) can edit it by committing to GitHub.
import type { ProductIngredients } from "./ingredients";
import data from "./products.json";

/** Where a product added in the app goes, on top of the routines designed in routines.ts. */
export type Placement = {
  /** See routineKey in routines.ts. */
  routine: string;
  /** after = a step of its own, following product `ref`; instead = an alternative to `ref`. */
  mode: "after" | "instead";
  ref: number;
  note: string;
};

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
  /** Chosen tile colour, e.g. "var(--recovery)". Absent: assigned by shelf position. */
  color?: string;
  /** Ran out: hidden from the product list and chat, and substituted in the routines. */
  finished: boolean;
  /** Almost out: still used, flagged in the routines and on the manage page. */
  runningLow?: boolean;
  /**
   * What takes over once finished: a product id, `null` to leave its steps out,
   * or absent to use the best match for each routine (see substitution.ts).
   */
  replacedBy?: number | null;
  /** Absent: nothing known, so clashes cannot be checked. */
  ingredients?: ProductIngredients;
  placements?: Placement[];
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

const slug = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** `brand-product.png`; numbered when taken, since a new photo needs a new name to be noticed. */
export function imageFileName(brand: string, name: string, taken: string[]): string {
  const full = slug(name).startsWith(`${slug(brand)}-`) ? slug(name) : slug(`${brand} ${name}`);
  const base = full || "product";
  let file = `${base}.png`;
  for (let n = 2; taken.includes(file); n++) file = `${base}-${n}.png`;
  return file;
}
