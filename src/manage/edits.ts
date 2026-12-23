// Pure helpers for the unsaved edits on the manage page.
import { plainName, type Product } from "../data/products";
import { designedRoutines } from "../data/routines";
import { changesFor } from "../data/substitution";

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
    ...(p.placements ? { placements: p.placements.map((x) => ({ ...x, ref: newIds.get(x.ref) ?? x.ref })) } : {}),
    ...(p.replacedBy != null ? { replacedBy: newIds.get(p.replacedBy) ?? p.replacedBy } : {}),
  }));
  const byId = new Map(moved.map((p) => [p.id, p]));
  const kept = latest.map((p) => byId.get(p.id) ?? p);
  return [...kept, ...moved.filter((p) => !latest.some((l) => l.id === p.id))];
}

export type Action = { kind: "out" | "back" | "add" | "edit"; id: number };

/** `past` holds, for each edit, the list as it was before it. */
export type Edits = { base: Product[]; list: Product[]; past: { list: Product[]; action: Action }[] };

export const startEdits = (list: Product[]): Edits => ({ base: list, list, past: [] });

/** Once nothing differs from the saved list there is nothing left to undo. */
const settle = (e: Edits): Edits => (changedProducts(e.base, e.list).length ? e : { ...e, past: [] });

export function applyEdit(e: Edits, list: Product[], action: Action): Edits {
  if (!changedProducts(e.list, list).length) return e;
  return settle({ ...e, list, past: [...e.past, { list: e.list, action }] });
}

export function undoEdit(e: Edits): Edits {
  const last = e.past[e.past.length - 1] as Edits["past"][number] | undefined;
  return last ? settle({ ...e, list: last.list, past: e.past.slice(0, -1) }) : e;
}

/** Moves unsaved edits (and their undo steps) onto a newer saved list. */
export function rebaseEdits(e: Edits, latest: Product[]): Edits {
  return settle({
    base: latest,
    list: rebase(e.base, e.list, latest),
    past: e.past.map((p) => ({ ...p, list: rebase(e.base, p.list, latest) })),
  });
}

/** How many routines are designed around this product, in stock or not. */
export const routineCount = (id: number, products: Product[]) =>
  designedRoutines(products).filter((r) => r.steps.some((s) => s.productId === id)).length;

export const routinesLabel = (n: number) => `${n} ${n === 1 ? "routine" : "routines"}`;

/** What happens to the routines when `id` is out, compared with having it. */
export function outImpact(id: number, products: Product[]): { replaced: number; skipped: number } {
  const withIt = products.map((p) => (p.id === id ? withStock(p, "in") : p));
  const without = products.map((p) => (p.id === id && !p.finished ? withStock(p, "finished") : p));
  const changes = changesFor(id, designedRoutines(products), withIt, without);
  const replaced = changes.filter((c) => c.outcome.product).length;
  return { replaced, skipped: changes.length - replaced };
}

/** Text of the save bar for the latest edit. */
export function describe(action: Action, products: Product[]): { title: string; sub: string } {
  const p = products.find((x) => x.id === action.id);
  if (!p) return { title: "unsaved changes", sub: "not saved yet" };
  const name = shortName(p.name).toLowerCase();
  if (action.kind === "add") return { title: `${name} is on the shelf`, sub: p.placements?.length ? `in ${routinesLabel(p.placements.length)}` : "not in any routine yet" };
  if (action.kind === "edit") return { title: `${name} updated`, sub: "not saved yet" };
  const { replaced, skipped } = outImpact(p.id, products);
  const used = replaced + skipped > 0;
  if (action.kind === "back") return { title: `${name} is back`, sub: used ? `back in ${routinesLabel(replaced + skipped)}` : "no routine depends on it" };
  const parts = [replaced && `replaced in ${routinesLabel(replaced)}`, skipped && `skipped in ${replaced ? skipped : routinesLabel(skipped)}`];
  return { title: `${name} is out`, sub: used ? parts.filter(Boolean).join(", ") : "no routine depends on it" };
}

export type Word = { text: string; big: boolean };

/** "*Pure Active* Cleanser" → words, each flagged when it is shown larger. */
export function parseName(name: string): Word[] {
  return name.split(/\*(.+?)\*/g).flatMap((part, i) =>
    part.replace(/\*/g, "").split(/\s+/).filter(Boolean).map((text) => ({ text, big: i % 2 === 1 })),
  );
}

/** The inverse of parseName: neighbouring large words share one pair of asterisks. */
export function formatName(words: Word[]): string {
  return words
    .map(({ text, big }, i) => `${big && !words[i - 1]?.big ? "*" : ""}${text}${big && !words[i + 1]?.big ? "*" : ""}`)
    .join(" ");
}

/** The large words alone, for short messages. */
const shortName = (name: string) =>
  parseName(name).filter((w) => w.big).map((w) => w.text).join(" ") || plainName({ name });
