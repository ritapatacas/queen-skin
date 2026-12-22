// Manage page (/?p=management): stock first, details second.
// Edits stay on the page until Save, which POSTs the list to api/products.ts; that
// commits src/data/products.json to GitHub and Vercel redeploys (~1 min).
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ALL_PRODUCTS, CATEGORY_ORDER, plainName, productImage, type Product } from "../data/products";
import { fetchSaved, password, saveProducts, type Failure } from "./api";
import { changedProducts, rebase, stockOf, withStock, type Stock } from "./edits";
import { FinishSheet } from "./FinishSheet";
import { ProductForm, type Details } from "./ProductForm";
import { closeManage } from "./route";
import "./manage.css";

const COLORS = ["var(--morning)", "var(--recovery)", "var(--peeling-lavender)", "var(--treatment)", "var(--blackheads)", "var(--pre-makeup)", "var(--irritated)", "var(--accent)", "var(--acne-breakout)"];
const colorOf = (id: number) => COLORS[id % COLORS.length];

const STOCK: { value: Stock; label: string }[] = [
  { value: "in", label: "In stock" },
  { value: "low", label: "Running low" },
  { value: "finished", label: "Finished" },
];

type Panel =
  /** `pick`: replacement selected to begin with. */
  | { kind: "finish"; id: number; pick?: number }
  | { kind: "edit"; id: number }
  /** `replacing`: the finished product this new one was bought to replace. */
  | { kind: "add"; replacing?: number };

function failureText(f: Failure): string {
  if (f === "unauthorized") return "Wrong password. Try again.";
  if (f === "conflict") return "The list changed while saving. Press Save again.";
  if (f === "offline") return "Couldn’t reach the server. Your changes are still here.";
  return `Couldn’t save: ${f.message}. Your changes are still here.`;
}

function emphasized(name: string) {
  return name.split(/\*(.+?)\*/g).map((part, i) => (i % 2 ? <em key={i}>{part}</em> : part));
}

export function ManagePage() {
  const [data, setData] = useState({ base: ALL_PRODUCTS, list: ALL_PRODUCTS });
  const [filter, setFilter] = useState<Stock | "all">("all");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [askPassword, setAskPassword] = useState(false);
  const [pw, setPw] = useState(password.get);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const files = useRef(new Map<string, File>());
  const [previews, setPreviews] = useState<Record<string, string>>({});

  const { base, list } = data;
  const changes = changedProducts(base, list);
  const dirty = changes.length > 0;
  const setList = (update: (l: Product[]) => Product[]) => {
    setMessage("");
    setData((d) => ({ ...d, list: update(d.list) }));
  };

  // The deployed bundle can be older than the last save, so start from the saved list.
  useEffect(() => {
    const stored = password.get();
    if (!stored) return;
    let active = true;
    fetchSaved(stored).then((res) => {
      if (!active || !("products" in res) || !res.products) return;
      const latest = res.products;
      setData((d) => ({ base: latest, list: rebase(d.base, d.list, latest) }));
    });
    return () => { active = false; };
  }, []);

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

  const sorted = useMemo(() => {
    const rank = (p: Product) => (CATEGORY_ORDER.indexOf(p.category) + 1 || 99);
    return [...list].sort((a, b) => rank(a) - rank(b));
  }, [list]);
  const visible = sorted.filter((p) => filter === "all" || stockOf(p) === filter);
  const count = (s: Stock) => list.filter((p) => stockOf(p) === s).length;
  const byId = (id: number) => list.find((p) => p.id === id);
  const imageOf = (p: Product) => previews[p.image] ?? productImage("cropped", p);
  const replace = (next: Product) => setList((l) => l.map((p) => (p.id === next.id ? next : p)));

  function chooseStock(p: Product, stock: Stock) {
    if (stock === "finished") setPanel({ kind: "finish", id: p.id });
    else replace(withStock(p, stock));
  }

  function submitDetails(details: Details, file: File | null) {
    if (file) {
      files.current.set(details.image, file);
      setPreviews((v) => ({ ...v, [details.image]: URL.createObjectURL(file) }));
    }
    if (panel?.kind === "edit") {
      const id = panel.id;
      setList((l) => l.map((p) => (p.id === id ? { ...p, ...details } : p)));
    } else {
      const id = Math.max(0, ...list.map((p) => p.id)) + 1;
      const replacing = panel?.kind === "add" ? panel.replacing : undefined;
      setList((l) => [...l, { ...details, id, finished: false }]);
      // Back to the replacement step, now with the new product picked.
      if (replacing !== undefined) return setPanel({ kind: "finish", id: replacing, pick: id });
    }
    setPanel(null);
  }

  async function save(e?: FormEvent) {
    e?.preventDefault();
    if (!pw) return setAskPassword(true);
    setBusy(true);
    setMessage("");
    const fail = (f: Failure) => {
      if (f === "unauthorized") {
        password.clear();
        setPw("");
        setAskPassword(true);
      }
      setMessage(failureText(f));
      setBusy(false);
    };

    const saved = await fetchSaved(pw);
    if ("failure" in saved) return fail(saved.failure);
    password.set(pw);
    setAskPassword(false);
    const latest = saved.products ?? base;
    const next = rebase(base, list, latest);
    const failure = await saveProducts(pw, next, latest, files.current);
    if (failure) return fail(failure);

    files.current.clear();
    setData({ base: next, list: next });
    setMessage("Saved. Your routines update in about a minute.");
    setBusy(false);
  }

  function leave() {
    if (dirty && !window.confirm("Leave without saving your changes?")) return;
    closeManage();
  }

  const panelProduct = panel && "id" in panel ? byId(panel.id) : undefined;

  return (
    <div className="mg-page">
      <header className="mg-header">
        <div className="mg-wrap">
          <button type="button" className="mg-back" onClick={leave}>
            <i className="fa-solid fa-arrow-left" aria-hidden /> Queen Skin
          </button>
          <h1>my products</h1>
          <p>Tell the app what is running low or finished. Finished products are replaced in every routine.</p>
        </div>
      </header>

      <div className="mg-bar">
        <div className="mg-wrap">
          <div className="mg-filters" role="group" aria-label="Filter products">
            {[{ value: "all" as const, label: "All" }, ...STOCK.slice(1)].map((f) => (
              <button key={f.value} type="button" aria-pressed={filter === f.value} onClick={() => setFilter(f.value)}>
                {f.label} <span>{f.value === "all" ? list.length : count(f.value)}</span>
              </button>
            ))}
          </div>
          <button type="button" className="mg-add" onClick={() => setPanel({ kind: "add" })}>
            <i className="fa-solid fa-plus" aria-hidden /> Add<span className="mg-wide-only"> product</span>
          </button>
        </div>
      </div>

      <main className="mg-wrap mg-main">
        {visible.length === 0 ? (
          <p className="mg-empty">{filter === "low" ? "Nothing is running low." : "Nothing is finished."}</p>
        ) : (
          <ul className="mg-grid">
            {visible.map((p) => {
              const stock = stockOf(p);
              const by = p.replacedBy != null ? byId(p.replacedBy) : undefined;
              return (
                <li key={p.id} className={`mg-card ${stock}`} style={{ background: stock === "finished" ? "var(--shadow-grey)" : colorOf(p.id) }}>
                  <div className="mg-card-top">
                    <span className="mg-eyebrow">{p.brand}</span>
                    <button type="button" className="mg-edit" onClick={() => setPanel({ kind: "edit", id: p.id })} aria-label={`Edit details of ${plainName(p)}`}>
                      <i className="fa-solid fa-pen" aria-hidden /> Edit
                    </button>
                  </div>
                  <div className="mg-card-mid">
                    <h2>{emphasized(p.name)}</h2>
                    {p.image && <img src={imageOf(p)} alt="" loading="lazy" />}
                  </div>
                  {stock === "finished" && (
                    <button type="button" className="mg-replaced" onClick={() => setPanel({ kind: "finish", id: p.id })}>
                      <span>{by ? `Replaced by ${plainName(by)}` : p.replacedBy === null ? "Not replaced" : "Replaced by the best match"}</span>
                      <u>Change</u>
                    </button>
                  )}
                  <div className="mg-stock" role="group" aria-label={`Stock of ${plainName(p)}`}>
                    {STOCK.map((s) => (
                      <button key={s.value} type="button" aria-pressed={stock === s.value} onClick={() => stock !== s.value && chooseStock(p, s.value)}>
                        {s.label}
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>

      {(dirty || message) && (
        <form className="mg-save" onSubmit={save}>
          <div className="mg-wrap">
            <p role="status">{message || `${changes.length} unsaved ${changes.length === 1 ? "change" : "changes"}`}</p>
            {dirty && (
              <div className="mg-row">
                {askPassword && (
                  <input type="password" aria-label="Password" placeholder="Password" autoComplete="current-password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} />
                )}
                <button type="button" className="mg-btn ghost" disabled={busy} onClick={() => { setList(() => base); setAskPassword(false); }}>Discard</button>
                <button className="mg-btn solid" disabled={busy || (askPassword && !pw)}>{busy ? "Saving…" : "Save"}</button>
              </div>
            )}
            {!dirty && <button type="button" className="mg-btn ghost" onClick={() => setMessage("")}>Dismiss</button>}
          </div>
        </form>
      )}

      {panel?.kind === "finish" && panelProduct && (
        <FinishSheet
          key={`finish-${panel.id}`}
          product={panelProduct}
          initialChoice={panel.pick ?? panelProduct.replacedBy}
          products={list}
          color={colorOf(panel.id)}
          imageOf={imageOf}
          onConfirm={(choice) => { replace(withStock(panelProduct, "finished", choice)); setPanel(null); }}
          onAddNew={() => setPanel({ kind: "add", replacing: panel.id })}
          onClose={() => setPanel(null)}
        />
      )}
      {(panel?.kind === "add" || (panel?.kind === "edit" && panelProduct)) && (
        <ProductForm
          key={panel.kind === "edit" ? `edit-${panel.id}` : "add"}
          product={panelProduct ?? null}
          category={panel.kind === "add" && panel.replacing !== undefined ? byId(panel.replacing)?.category : undefined}
          color={panelProduct ? colorOf(panelProduct.id) : "var(--primary)"}
          currentImage={panelProduct?.image ? imageOf(panelProduct) : undefined}
          onSubmit={submitDetails}
          onClose={() => setPanel(panel.kind === "add" && panel.replacing !== undefined ? { kind: "finish", id: panel.replacing } : null)}
        />
      )}
    </div>
  );
}
