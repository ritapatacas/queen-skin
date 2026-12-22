// Pure helpers for the unsaved edits on the manage page.
import type { Product } from "../data/products";

export type Stock = "in" | "low" | "finished";

export const stockOf = (p: Product): Stock => (p.finished ? "finished" : p.runningLow ? "low" : "in");

/** Sets the stock state, keeping only the fields that state needs. */
export function withStock(p: Product, stock: Stock, replacedBy?: number | null): Product {
  const { runningLow: _low, replacedBy: _by, ...rest } = p;
  return {
    ...rest,
    finished: stock === "finished",
    ...(stock === "low" ? { runningLow: true } : {}),
    ...(stock === "finished" && replacedBy !== undefined ? { replacedBy } : {}),
  };
}

const key = (p: Product) => JSON.stringify(Object.entries(p).sort(([a], [b]) => (a < b ? -1 : 1)));

export function changedProducts(base: Product[], list: Product[]): Product[] {
  const before = new Map(base.map((p) => [p.id, key(p)]));
  return list.filter((p) => before.get(p.id) !== key(p));
}

/** Re-applies the edits made on `base` to a newer saved list. New products get free ids. */
export function rebase(base: Product[], list: Product[], latest: Product[]): Product[] {
  const changed = changedProducts(base, list);
  const isNew = (p: Product) => !base.some((b) => b.id === p.id);
  let nextId = Math.max(0, ...latest.map((p) => p.id), ...list.map((p) => p.id)) + 1;
  const newIds = new Map<number, number>();
  for (const p of changed) if (isNew(p)) newIds.set(p.id, latest.some((l) => l.id === p.id) ? nextId++ : p.id);

  const moved = changed.map((p): Product => ({
    ...p,
    id: newIds.get(p.id) ?? p.id,
    ...(p.replacedBy != null ? { replacedBy: newIds.get(p.replacedBy) ?? p.replacedBy } : {}),
  }));
  const byId = new Map(moved.map((p) => [p.id, p]));
  const kept = latest.map((p) => byId.get(p.id) ?? p);
  return [...kept, ...moved.filter((p) => !latest.some((l) => l.id === p.id))];
}
