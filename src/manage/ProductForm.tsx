// Add or edit a product. Nothing is saved here: the result goes back to the list.
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { CATEGORY_ORDER, plainName, type Product } from "../data/products";
import { formatName, parseName } from "./edits";
import { Sheet } from "./Sheet";

/** What the form edits; stock and replacement are handled by the list. */
export type Details = Omit<Product, "id" | "finished" | "runningLow" | "replacedBy">;

const PRIORITIES = [["essencial", "essential"], ["muito_util", "very useful"], ["complementar", "complementary"]];
const ZONES = [["forehead", "Forehead"], ["cheeks", "Cheeks"], ["nose", "Nose"], ["chin", "Chin"], ["eyes", "Eye contour"], ["neck", "Neck"], ["spot", "Active lesion"]];
const MORE = [["function", "function"], ["frequency", "frequency"], ["applicationTime", "waiting time"], ["tips", "tip"], ["avoids", "avoid"]] as const;
const MAX_IMAGE_MB = 3;

const EMPTY: Details = {
  name: "", brand: "", category: "Moisturizer", url: "", image: "", function: "",
  faceZones: ["forehead", "cheeks", "nose", "chin"], frequency: "", application: "",
  applicationTime: "", tips: "", avoids: "", priority: "complementar",
};

function detailsOf(p: Product): Details {
  const { id: _id, finished: _finished, runningLow: _low, replacedBy: _by, ...details } = p;
  return details;
}

const slug = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function ProductForm({ product, category, color, currentImage, replacement, onChangeReplacement, onSubmit, onClose }: {
  product: Product | null;
  /** Starting category for a new product. */
  category?: string;
  color: string;
  currentImage?: string;
  /** For a product that is out: what takes its place. */
  replacement?: string;
  onChangeReplacement?: () => void;
  onSubmit: (details: Details, runningLow: boolean, file: File | null) => void;
  onClose: () => void;
}) {
  const [d, setD] = useState<Details>(product ? detailsOf(product) : { ...EMPTY, category: category ?? EMPTY.category });
  const [name, setName] = useState(product ? plainName(product) : "");
  const [big, setBig] = useState<number[]>(product ? parseName(product.name).flatMap((w, i) => (w.big ? [i] : [])) : [0]);
  const [low, setLow] = useState(!!product?.runningLow);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState(currentImage);
  const [imageError, setImageError] = useState("");
  const [error, setError] = useState("");

  const words = parseName(plainName({ name })).map((w, i) => ({ ...w, big: big.includes(i) }));
  const categories = [...new Set([...CATEGORY_ORDER, d.category])];
  const set = (change: Partial<Details>) => setD((v) => ({ ...v, ...change }));
  const flip = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function pickImage(input: HTMLInputElement) {
    const f = input.files?.[0];
    if (!f) return;
    const problem = f.type !== "image/png" ? "Use a PNG image." : f.size > MAX_IMAGE_MB * 1_000_000 ? `Use an image under ${MAX_IMAGE_MB} MB.` : "";
    setImageError(problem);
    if (problem) input.value = "";
    else setFile(f);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const brand = d.brand.trim();
    if (!brand || !words.length) return setError("Brand and name are the only two it can’t do without.");
    // A fresh file name each time: the server never overwrites an existing image.
    const image = file ? `${slug(`${brand} ${name}`) || "product"}-${Date.now().toString(36)}.png` : d.image;
    onSubmit({ ...d, name: formatName(words), brand, image }, low, file);
  }

  const chip = (label: string, on: boolean, pick: () => void) => (
    <button key={label} type="button" className="mg-pick" aria-pressed={on} onClick={pick}>{label}</button>
  );
  const group = (label: string, children: ReactNode, boxed = false) => (
    <div role="group" aria-label={label} className={boxed ? "mg-box" : undefined}>
      <div className="mg-label">{label}</div>
      <div className="mg-picks">{children}</div>
    </div>
  );

  return (
    <Sheet color={color} label={product ? `Edit ${plainName(product)}` : "New product"} onClose={onClose}>
      <form className="mg-form" onSubmit={submit} noValidate>
        <div>
          <h1 className="mg-kicker">{product ? "edit product" : "new product"}</h1>
          <label className="mg-line">
            <span>brand</span>
            <input value={d.brand} placeholder="e.g. Bioderma" required onChange={(e) => set({ brand: e.target.value })} />
          </label>
          <label className="mg-line name">
            <span>name</span>
            <input value={name} placeholder="product name" required onChange={(e) => setName(e.target.value)} />
          </label>
          {words.length > 0 && (
            <div className="mg-look" role="group" aria-label="How it looks">
              <div className="mg-label">how it looks · tap a word to make it big</div>
              <div className="mg-words">
                {words.map((w, i) => (
                  <button key={i} type="button" aria-pressed={w.big} onClick={() => setBig(flip(big, i))}>{w.text}</button>
                ))}
              </div>
            </div>
          )}
        </div>

        {product && !product.finished && group("stock", chip("running low", low, () => setLow(!low)))}
        {product?.finished && (
          <div className="mg-box mg-between">
            <span><span className="mg-label">out of stock</span>{replacement}</span>
            <button type="button" className="mg-text-btn" onClick={onChangeReplacement}>change</button>
          </div>
        )}

        {group("category", categories.map((c) => chip(c, d.category === c, () => set({ category: c }))))}
        {group("application zones", ZONES.map(([id, label]) => chip(label, d.faceZones.includes(id), () => set({ faceZones: flip(d.faceZones, id) }))), true)}
        {group("priority", PRIORITIES.map(([id, label]) => chip(label, d.priority === id, () => set({ priority: id }))))}

        <label className="mg-apply">
          <span className="mg-label">apply</span>
          <textarea rows={product ? 7 : 3} value={d.application} placeholder="how to apply it, and how long to wait" onChange={(e) => set({ application: e.target.value })} />
        </label>

        <div>
          <label className="mg-box mg-between mg-file">
            {preview && <img src={preview} alt="Current photo" />}
            <span><strong>photo</strong> (png)</span>
            <input type="file" accept="image/png" onChange={(e) => pickImage(e.target)} />
          </label>
          {imageError && <p role="alert" className="mg-form-msg">{imageError}</p>}
        </div>

        <details>
          <summary>more details (optional)</summary>
          {MORE.map(([k, label]) => (
            <label key={k} className="mg-line">
              <span>{label}</span>
              <textarea rows={1} value={d[k]} onChange={(e) => set({ [k]: e.target.value })} />
            </label>
          ))}
          <label className="mg-line">
            <span>product link</span>
            <input type="url" value={d.url} placeholder="https://" onChange={(e) => set({ url: e.target.value })} />
          </label>
        </details>

        <div>
          <button className="mg-cta">{product ? "done" : "add to shelf"}</button>
          <p role="status" className="mg-form-msg">{error}</p>
        </div>
      </form>
    </Sheet>
  );
}
