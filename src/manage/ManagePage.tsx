// Manage page (/?p=management): what is on the shelf, and what ran out.
// Edits stay on the page until save, which POSTs the list to api/products.ts; that
// commits src/data/products.json to GitHub and Vercel redeploys (~1 min).
import { useEffect, useMemo, useRef, useState } from "react";
import { RadialMenu, useRadialMenuItems } from "../components/RadialMenu";
import { ALL_PRODUCTS, byCategory, plainName, productImage, type Product } from "../data/products";
import { getProductColor, useIsMobile } from "../shared";
import { failureText, fetchSaved, password, saveProducts, type Failure } from "./api";
import { applyEdit, changedProducts, describe, rebaseEdits, startEdits, undoEdit, withStock, type Action } from "./edits";
import { FinishSheet } from "./FinishSheet";
import { Plus } from "./icons";
import { PasswordGate } from "./PasswordGate";
import { ProductForm, type Details } from "./ProductForm";
import { ProductRow } from "./ProductRow";
import { closeManage } from "./route";
import "./manage.css";

/** Sheets can stack: edit → replacement → new product. */
type Panel =
  /** `pick`: replacement selected to begin with. */
  | { kind: "replace"; id: number; pick?: number }
  | { kind: "edit"; id: number }
  /** `replacing`: the product this new one was bought to replace. */
  | { kind: "add"; replacing?: number };

type Filter = "all" | "in" | "out";

/** Based on the list the app loaded with, so marking a product never recolours the others. */
function colorOf(id: number) {
  const loaded = ALL_PRODUCTS.find((p) => p.id === id);
  if (!loaded) return "var(--peeling-lavender)";
  return loaded.finished ? "var(--acne-breakout)" : getProductColor(loaded);
}

export function ManagePage() {
  const isMobile = useIsMobile();
  const [edits, setEdits] = useState(() => startEdits(ALL_PRODUCTS));
  // `pnpm dev` has no API to check a password against.
  const [unlocked, setUnlocked] = useState(import.meta.env.DEV);
  const [gateNotice, setGateNotice] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [panels, setPanels] = useState<Panel[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ title: string; sub: string } | null>(null);
  const [scrollTo, setScrollTo] = useState<number | null>(null);
  const files = useRef(new Map<string, File>());
  const [previews, setPreviews] = useState<Record<string, string>>({});

  const { base, list, past } = edits;
  const changes = changedProducts(base, list).length;
  const dirty = changes > 0;

  useEffect(() => {
    const title = document.title;
    document.title = "Manage products — Queen Skin";
    return () => { document.title = title; };
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    if (scrollTo === null) return;
    document.getElementById(`product-${scrollTo}`)?.scrollIntoView({ block: "center" });
    setScrollTo(null);
  }, [scrollTo]);

  // The menu button sits above the save bar, whatever its height.
  const bar = useRef<HTMLDivElement>(null);
  const [barHeight, setBarHeight] = useState(0);
  const showBar = unlocked && (dirty || !!notice);
  useEffect(() => {
    if (!showBar || !bar.current) return setBarHeight(0);
    const el = bar.current;
    const observer = new ResizeObserver(() => setBarHeight(el.offsetHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, [showBar]);

  const sorted = useMemo(() => [...list].sort(byCategory), [list]);
  const visible = sorted.filter((p) => filter === "all" || p.finished === (filter === "out"));
  const outCount = list.filter((p) => p.finished).length;
  const byId = (id: number) => list.find((p) => p.id === id);
  const imageOf = (p: Product) => previews[p.image] ?? productImage("cropped", p);

  function edit(update: (l: Product[]) => Product[], action: Action) {
    setNotice(null);
    setEdits((e) => applyEdit(e, update(e.list), action));
  }
  const replace = (next: Product, kind: Action["kind"]) =>
    edit((l) => l.map((p) => (p.id === next.id ? next : p)), { kind, id: next.id });

  const open = (panel: Panel) => setPanels((s) => [...s, panel]);
  const close = () => setPanels((s) => s.slice(0, -1));

  function submitDetails(panel: Panel, details: Details, runningLow: boolean, file: File | null) {
    if (file) {
      files.current.set(details.image, file);
      setPreviews((v) => ({ ...v, [details.image]: URL.createObjectURL(file) }));
    }
    close();
    if (panel.kind === "edit") {
      const p = { ...byId(panel.id)!, ...details };
      return replace(p.finished ? p : withStock(p, runningLow ? "low" : "in"), "edit");
    }
    const id = Math.max(0, ...list.map((p) => p.id)) + 1;
    edit((l) => [...l, { ...details, id, finished: false }], { kind: "add", id });
    if (panel.kind === "add" && panel.replacing !== undefined) {
      // Back to the replacement step, now with the new product picked.
      setPanels((s) => s.map((x) => (x.kind === "replace" ? { ...x, pick: id } : x)));
    } else {
      setFilter("all");
      setScrollTo(id);
    }
  }

  async function save() {
    setBusy(true);
    setNotice(null);
    const fail = (f: Failure) => {
      setBusy(false);
      if (f === "unauthorized") {
        password.clear();
        setGateNotice("The password no longer works. Your changes are still here.");
        setUnlocked(false);
      } else {
        setNotice({ title: "not saved", sub: failureText(f) });
      }
    };

    const pw = password.get();
    const saved = await fetchSaved(pw);
    if ("failure" in saved) return fail(saved.failure);
    const next = rebaseEdits(edits, saved.products ?? base);
    const failure = await saveProducts(pw, next.list, next.base, files.current);
    if (failure) return fail(failure);

    files.current.clear();
    setEdits(startEdits(next.list));
    setNotice({ title: "saved", sub: "live in the app in about a minute" });
    setBusy(false);
  }

  function leave(tab?: string) {
    if (dirty && !window.confirm("Leave without saving your changes?")) return;
    closeManage(tab);
  }
  const menuItems = useRadialMenuItems({
    onNight: () => leave("noite"),
    onMorning: () => leave("manha"),
    onProducts: () => leave("produtos"),
    onMore: () => leave("mais"),
  });

  function replacementText(p: Product) {
    if (p.replacedBy === null) return "not replaced";
    const by = p.replacedBy !== undefined && byId(p.replacedBy);
    return by ? `replaced by ${plainName(by)}` : "replaced by the best match in each routine";
  }

  const last = past.length ? past[past.length - 1].action : undefined;
  const text = notice ?? (last ? describe(last, list) : { title: `${changes} ${changes === 1 ? "change" : "changes"}`, sub: "not saved yet" });
  const canChange = !notice && last?.kind === "out" && text.sub !== "no routine depends on it";

  return (
    <div className="mg-page" style={{ paddingBottom: barHeight }}>
      <header className="mg-header">
        <div className="mg-wrap">
          <button type="button" className="mg-back" onClick={() => leave()}>
            <i className="fa-solid fa-arrow-left" aria-hidden /> Queen Skin
          </button>
          <h1>manage</h1>
          <p>what’s on the shelf, and what ran out{isMobile && unlocked && <span>swipe left to edit</span>}</p>
        </div>
      </header>

      {!unlocked ? (
        <main className="mg-wrap mg-main">
          <PasswordGate
            notice={gateNotice}
            onUnlock={(saved) => {
              if (saved) setEdits((e) => rebaseEdits(e, saved));
              setGateNotice("");
              setUnlocked(true);
            }}
          />
        </main>
      ) : (
        <main className="mg-wrap mg-main" inert={busy}>
          <div className="mg-filters" role="group" aria-label="Filter products">
            {([["all", "All", list.length], ["in", "On the shelf", list.length - outCount], ["out", "Out", outCount]] as const).map(([id, label, n]) => (
              <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label} {n}</button>
            ))}
          </div>
          <button type="button" className="mg-add" onClick={() => open({ kind: "add" })}>add product <Plus /></button>
          <ul className="mg-list">
            {visible.map((p) => (
              <ProductRow
                key={p.id}
                product={p}
                color={colorOf(p.id)}
                image={p.image ? imageOf(p) : undefined}
                isMobile={isMobile}
                onToggle={() => replace(withStock(p, p.finished ? "in" : "finished"), p.finished ? "back" : "out")}
                onEdit={() => open({ kind: "edit", id: p.id })}
              />
            ))}
          </ul>
          {visible.length === 0 && <p className="mg-empty">{filter === "out" ? "Nothing is out. The shelf is full." : "Nothing on the shelf."}</p>}
        </main>
      )}

      {showBar && (
        <div className="mg-save" ref={bar}>
          <div className="mg-wrap">
            <div className="mg-save-text">
              <div role="status">
                <strong>{text.title}</strong>
                <span>{text.sub}</span>
              </div>
              {canChange && <button type="button" className="mg-text-btn" disabled={busy} onClick={() => open({ kind: "replace", id: last.id })}>change</button>}
            </div>
            {dirty && (
              <div className="mg-save-actions">
                <button type="button" className="mg-text-btn" disabled={busy} onClick={() => { setNotice(null); setEdits(undoEdit); }}>undo</button>
                <button type="button" className="mg-save-btn" disabled={busy} onClick={save}>{busy ? "saving…" : changes > 1 ? `save ${changes}` : "save"}</button>
              </div>
            )}
          </div>
        </div>
      )}

      <RadialMenu items={menuItems} liftBy={barHeight} />

      {panels.map((panel, depth) => {
        const p = "id" in panel ? byId(panel.id) : undefined;
        if (panel.kind === "replace") {
          return p && (
            <FinishSheet
              key={`${depth}-${panel.id}-${panel.pick}`}
              product={p}
              initialChoice={panel.pick ?? p.replacedBy}
              products={list}
              color={colorOf(p.id)}
              imageOf={imageOf}
              onConfirm={(choice) => { replace(withStock(p, "finished", choice), "out"); close(); }}
              onAddNew={() => open({ kind: "add", replacing: p.id })}
              onClose={close}
            />
          );
        }
        const replacing = panel.kind === "add" && panel.replacing !== undefined ? byId(panel.replacing) : undefined;
        return (
          <ProductForm
            key={depth}
            product={p ?? null}
            category={replacing?.category}
            color={p ? colorOf(p.id) : "var(--peeling-lavender)"}
            currentImage={p?.image ? imageOf(p) : undefined}
            replacement={p?.finished ? replacementText(p) : undefined}
            onChangeReplacement={p && (() => open({ kind: "replace", id: p.id }))}
            onSubmit={(details, low, file) => submitDetails(panel, details, low, file)}
            onClose={close}
          />
        );
      })}
    </div>
  );
}
