// In-app product editor: mark products as finished, add new ones.
// Saving POSTs the whole list to api/products.ts, which commits src/data/products.json
// to GitHub; Vercel then redeploys (~1 min). Single user, password only.
import { useState, type CSSProperties } from "react";
import { ALL_PRODUCTS, type Product } from "../data/products";

const PW_KEY = "queen-skin-admin-pw";
const PRIORITIES = ["essencial", "muito_util", "complementar"];

const card: CSSProperties = { background: "var(--white)", borderRadius: 12, padding: "1rem", border: "1px solid var(--border-light)" };
const btn: CSSProperties = { padding: "0.5rem 1rem", borderRadius: 999, border: "none", background: "var(--primary)", color: "var(--white)", cursor: "pointer", fontSize: "0.85rem" };
const btnGhost: CSSProperties = { ...btn, background: "transparent", color: "var(--primary)", border: "1px solid var(--primary)" };
const input: CSSProperties = { width: "100%", padding: "0.5rem", borderRadius: 8, border: "1px solid var(--border-stroke)", fontSize: "0.85rem", background: "var(--white)" };
const clean = (name: string) => name.replace(/\*/g, "");

function slugify(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1]);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

const emptyDraft = {
  name: "", brand: "", category: "Moisturizer", function: "", frequency: "", application: "",
  applicationTime: "", tips: "", avoids: "", priority: "complementar", url: "",
};

export function AdminPanel() {
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState(() => localStorage.getItem(PW_KEY) ?? "");
  const [unlocked, setUnlocked] = useState(false);
  const [list, setList] = useState<Product[]>(ALL_PRODUCTS);
  const [draft, setDraft] = useState<typeof emptyDraft | null>(null);
  const [image, setImage] = useState<File | null>(null);
  const [status, setStatus] = useState<string>("");
  const [busy, setBusy] = useState(false);

  const finished = ALL_PRODUCTS.filter((p) => p.finished);
  const categories = [...new Set(ALL_PRODUCTS.map((p) => p.category))];
  const dirty = JSON.stringify(list) !== JSON.stringify(ALL_PRODUCTS);

  async function unlock() {
    setBusy(true);
    setStatus("");
    const res = await fetch("/api/products", { headers: { "x-admin-password": pw } }).catch(() => null);
    setBusy(false);
    if (res?.ok) {
      localStorage.setItem(PW_KEY, pw);
      setUnlocked(true);
    } else {
      localStorage.removeItem(PW_KEY);
      setStatus(res?.status === 401 ? "Password errada." : "Não foi possível verificar (sem ligação?).");
    }
  }

  function addDraft() {
    if (!draft || !draft.name.trim() || !draft.brand.trim()) {
      setStatus("Nome e marca são obrigatórios.");
      return;
    }
    const id = Math.max(0, ...list.map((p) => p.id)) + 1;
    const product: Product = {
      ...draft,
      id,
      image: image ? `${slugify(`${draft.brand} ${draft.name}`)}.png` : "",
      faceZones: ["forehead", "cheeks", "nose", "chin"],
      finished: false,
    };
    setList([...list, product]);
    setDraft(null);
    setStatus(`"${clean(product.name)}" adicionado — carrega em Guardar.`);
  }

  async function save() {
    setBusy(true);
    setStatus("A guardar…");
    const added = list.find((p) => !ALL_PRODUCTS.some((o) => o.id === p.id) && p.image);
    const body = {
      products: list,
      base: ALL_PRODUCTS,
      image: image && added ? { name: added.image, base64: await fileToBase64(image) } : undefined,
    };
    const res = await fetch("/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-password": pw },
      body: JSON.stringify(body),
    }).catch(() => null);
    setBusy(false);
    if (res?.ok) {
      setImage(null);
      setStatus("Guardado ✓ — aparece na app em ~1 minuto (recarrega a página).");
    } else if (res?.status === 409) {
      setStatus("Os produtos mudaram entretanto. Recarrega a página e tenta de novo.");
    } else if (res?.status === 401) {
      setUnlocked(false);
      setStatus("Password errada.");
    } else {
      setStatus(`Erro ao guardar${res ? ` (${res.status}: ${await res.text()})` : " (sem ligação?)"}.`);
    }
  }

  return (
    <section style={{ padding: "1.25rem 1.5rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
      {finished.length > 0 && (
        <details style={card}>
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>Acabados ({finished.length})</summary>
          <ul style={{ margin: "0.75rem 0 0", paddingLeft: "1.2rem", color: "var(--text-secondary)", fontSize: "0.85rem" }}>
            {finished.map((p) => <li key={p.id}>{clean(p.name)} — {p.brand}</li>)}
          </ul>
        </details>
      )}

      {!open ? (
        <button style={{ ...btnGhost, alignSelf: "flex-start" }} onClick={() => setOpen(true)}>
          <i className="fa-solid fa-pen" /> Gerir produtos
        </button>
      ) : !unlocked ? (
        <div style={{ ...card, display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
          <input style={{ ...input, flex: 1, minWidth: 160 }} type="password" placeholder="Password" value={pw}
            onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => e.key === "Enter" && unlock()} autoFocus />
          <button style={btn} disabled={busy || !pw} onClick={unlock}>Entrar</button>
          <button style={btnGhost} onClick={() => setOpen(false)}>Fechar</button>
        </div>
      ) : (
        <div style={{ ...card, display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <strong>Gerir produtos</strong>
            <button style={btnGhost} onClick={() => setOpen(false)}>Fechar</button>
          </div>

          {list.map((p) => (
            <label key={p.id} style={{ display: "flex", alignItems: "center", gap: "0.6rem", fontSize: "0.85rem", opacity: p.finished ? 0.5 : 1 }}>
              <input type="checkbox" checked={p.finished}
                onChange={(e) => setList(list.map((x) => (x.id === p.id ? { ...x, finished: e.target.checked } : x)))} />
              <span style={{ flex: 1, textDecoration: p.finished ? "line-through" : "none" }}>
                {clean(p.name)} <span style={{ color: "var(--text-muted)" }}>· {p.brand}</span>
              </span>
              <span style={{ color: "var(--text-muted)", fontSize: "0.75rem" }}>{p.finished ? "acabou" : ""}</span>
            </label>
          ))}
          <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", margin: 0 }}>Marca a caixa quando um produto acaba.</p>

          {draft ? (
            <div style={{ display: "grid", gap: "0.5rem", borderTop: "1px solid var(--border-light)", paddingTop: "0.75rem" }}>
              <strong style={{ fontSize: "0.9rem" }}>Novo produto</strong>
              <input style={input} placeholder="Nome *" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              <input style={input} placeholder="Marca *" value={draft.brand} onChange={(e) => setDraft({ ...draft, brand: e.target.value })} />
              <select style={input} value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
                {categories.map((c) => <option key={c}>{c}</option>)}
              </select>
              <select style={input} value={draft.priority} onChange={(e) => setDraft({ ...draft, priority: e.target.value })}>
                {PRIORITIES.map((c) => <option key={c}>{c}</option>)}
              </select>
              {(["function", "frequency", "application", "applicationTime", "tips", "avoids", "url"] as const).map((k) => (
                <textarea key={k} style={{ ...input, minHeight: k === "application" ? 70 : 38 }} placeholder={{
                  function: "Para que serve", frequency: "Quando / frequência", application: "Como aplicar",
                  applicationTime: "Tempo (ex: wait 1min)", tips: "Dicas", avoids: "Evitar / incompatibilidades", url: "Link do produto",
                }[k]} value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} />
              ))}
              <label style={{ fontSize: "0.8rem" }}>Imagem (PNG): <input type="file" accept="image/png" onChange={(e) => setImage(e.target.files?.[0] ?? null)} /></label>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button style={btn} onClick={addDraft}>Adicionar à lista</button>
                <button style={btnGhost} onClick={() => setDraft(null)}>Cancelar</button>
              </div>
            </div>
          ) : (
            <button style={{ ...btnGhost, alignSelf: "flex-start" }} onClick={() => setDraft({ ...emptyDraft })}>+ Adicionar produto</button>
          )}

          <button style={{ ...btn, alignSelf: "flex-start", opacity: dirty && !busy ? 1 : 0.5 }} disabled={!dirty || busy} onClick={save}>Guardar</button>
        </div>
      )}
      {status && <p style={{ fontSize: "0.8rem", color: "var(--text-secondary)", margin: 0 }}>{status}</p>}
    </section>
  );
}
