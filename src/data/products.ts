// Product catalogue. The data lives in products.json so the in-app admin panel
// (src/admin/AdminPanel.tsx → api/products.ts) can edit it by committing to GitHub.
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
  /** Ran out: hidden from routines, product list and chat; shown under "Acabados". */
  finished: boolean;
};

export const ALL_PRODUCTS: Product[] = data as Product[];

export const FINISHED_IDS = new Set(ALL_PRODUCTS.filter((p) => p.finished).map((p) => p.id));

/** Drops steps that use a finished product and renumbers the rest. */
export function withoutFinished<S extends { num: number; productId?: number | null }>(
  steps: S[],
  finished: Set<number> = FINISHED_IDS,
): S[] {
  return steps.filter((s) => s.productId == null || !finished.has(s.productId)).map((s, i): S => ({ ...s, num: i + 1 }));
}
