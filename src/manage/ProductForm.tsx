// Add or edit a product's details.
import { useEffect, useState, type FormEvent } from "react";
import { CATEGORY_ORDER, plainName, type Product } from "../data/products";
import { Sheet } from "./Sheet";

export type Details = Omit<Product, "id" | "finished" | "runningLow" | "replacedBy">;

const PRIORITIES = [["essencial", "Essential"], ["muito_util", "Very useful"], ["complementar", "Complementary"]];
const ZONES = [["forehead", "Forehead"], ["cheeks", "Cheeks"], ["nose", "Nose"], ["chin", "Chin"], ["eyes", "Eye contour"], ["neck", "Neck"], ["spot", "Active lesion"]];
const MAX_IMAGE_MB = 3;

const EMPTY: Details = {
  name: "", brand: "", category: "Moisturizer", url: "", image: "", function: "",
  faceZones: ["forehead", "cheeks", "nose", "chin"], frequency: "", application: "",
  applicationTime: "", tips: "", avoids: "", priority: "complementar",
};

const slug = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

type TextKey = "name" | "brand" | "url" | "function" | "frequency" | "application" | "applicationTime" | "tips" | "avoids";

export function ProductForm({ product, category, color, currentImage, onSubmit, onClose }: {
  product: Product | null;
  /** Starting category for a new product. */
  category?: string;
  color: string;
  currentImage?: string;
  onSubmit: (details: Details, file: File | null) => void;
  onClose: () => void;
}) {
  const [d, setD] = useState<Details>(product ?? { ...EMPTY, category: category ?? EMPTY.category });
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState(currentImage);
  const [imageError, setImageError] = useState("");
  const categories = [...new Set([...CATEGORY_ORDER, d.category])];

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function pickImage(f: File | undefined) {
    if (!f) return;
    if (f.type !== "image/png") return setImageError("Use a PNG image.");
    if (f.size > MAX_IMAGE_MB * 1_000_000) return setImageError(`Use an image under ${MAX_IMAGE_MB} MB.`);
    setImageError("");
    setFile(f);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const name = d.name.trim(), brand = d.brand.trim();
    // A fresh file name each time: the server never overwrites an existing image.
    const image = file ? `${slug(`${brand} ${name}`) || "product"}-${Date.now().toString(36)}.png` : d.image;
    onSubmit({ ...d, name, brand, image }, file);
  }

  const field = (k: TextKey, label: string, opts: { hint?: string; required?: boolean; long?: boolean; type?: string } = {}) => (
    <label className={`mg-field${opts.long ? " wide" : ""}`}>
      <span>{label}</span>
      {opts.long ? (
        <textarea rows={2} value={d[k]} placeholder={opts.hint} onChange={(e) => setD({ ...d, [k]: e.target.value })} />
      ) : (
        <input type={opts.type ?? "text"} value={d[k]} placeholder={opts.hint} required={opts.required}
          pattern={opts.required ? ".*\\S.*" : undefined} onChange={(e) => setD({ ...d, [k]: e.target.value })} />
      )}
    </label>
  );

  return (
    <Sheet color={color} label={product ? `Edit ${plainName(product)}` : "Add product"} onClose={onClose}>
      <h2 className="mg-sheet-title">{product ? `edit ${plainName(product)}` : "add product"}</h2>
      <form onSubmit={submit}>
        <div className="mg-fields">
          {field("name", "Name", { required: true, hint: "*Hydrabio* Gel-Crème" })}
          {field("brand", "Brand", { required: true })}
          <p className="mg-hint wide">Put *asterisks* around the word to show larger.</p>
          <label className="mg-field">
            <span>Category</span>
            <select value={d.category} onChange={(e) => setD({ ...d, category: e.target.value })}>
              {categories.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="mg-field">
            <span>Priority</span>
            <select value={d.priority} onChange={(e) => setD({ ...d, priority: e.target.value })}>
              {PRIORITIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>

          <label className="mg-photo wide">
            <span className="mg-option-img">{preview ? <img src={preview} alt="" /> : <i className="fa-solid fa-image" aria-hidden />}</span>
            <span className="mg-option-text">
              <strong>{preview ? "Change photo" : "Add a photo"}</strong>
              <small>{imageError || `PNG, up to ${MAX_IMAGE_MB} MB`}</small>
            </span>
            <input type="file" accept="image/png" onChange={(e) => pickImage(e.target.files?.[0])} />
          </label>

          {field("function", "What it does", { long: true })}
          {field("application", "How to apply", { long: true })}
          {field("applicationTime", "Timing", { hint: "wait 1min" })}
          {field("url", "Product link", { hint: "https://", type: "url" })}
          {field("frequency", "When to use it", { long: true })}
          {field("tips", "Tips", { long: true })}
          {field("avoids", "Don’t combine with", { long: true })}

          <fieldset className="mg-zones wide">
            <legend>Where it goes</legend>
            {ZONES.map(([id, label]) => (
              <label key={id}>
                <input type="checkbox" checked={d.faceZones.includes(id)}
                  onChange={(e) => setD({ ...d, faceZones: e.target.checked ? [...d.faceZones, id] : d.faceZones.filter((z) => z !== id) })} />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>
        </div>
        <div className="mg-row mg-actions">
          <button className="mg-btn solid">{product ? "Apply changes" : "Add product"}</button>
          <button type="button" className="mg-btn ghost" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Sheet>
  );
}
