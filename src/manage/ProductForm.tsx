// Add or edit a product. Nothing is saved here: the result goes back to the list.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ACTIVES, detectActives, missingFromList, tidyInci, type ProductIngredients } from "../data/ingredients";
import { CATEGORY_ORDER, imageFileName, plainName, type Placement, type Product } from "../data/products";
import { productColors } from "../shared";
import { askSuggestion, failureText, fetchPage, fetchProduct } from "./api";
import { formatName, parseName } from "./edits";
import { makePhoto, type Photo } from "./photo";
import { ProductSearch } from "./ProductSearch";
import { RoutinePicker } from "./RoutinePicker";
import { Sheet } from "./Sheet";
import { allowedPlacements, canBePlaced, PRIORITIES, readSuggestion, suggestionRequest, ZONES } from "./suggestion";

/** What the form edits; stock and replacement are handled by the list. */
export type Details = Omit<Product, "id" | "finished" | "runningLow" | "replacedBy">;

const MORE = [["function", "function"], ["frequency", "frequency"], ["applicationTime", "waiting time"], ["tips", "tip"], ["avoids", "avoid"]] as const;
const MAX_IMAGE_MB = 20;

const EMPTY: Details = {
  name: "", brand: "", category: "Moisturizer", url: "", image: "", function: "",
  faceZones: ["forehead", "cheeks", "nose", "chin"], frequency: "", application: "",
  applicationTime: "", tips: "", avoids: "", priority: "complementar", color: "var(--peeling-lavender)",
};

function detailsOf(p: Product): Details {
  const { id: _id, finished: _finished, runningLow: _low, replacedBy: _by, ...details } = p;
  return details;
}

const COLOR_NAMES: Record<string, string> = {
  morning: "sage green", recovery: "teal", "peeling-lavender": "lavender", treatment: "navy", blackheads: "slate",
  "pre-makeup": "terracotta", irritated: "rose", acne: "coral", accent: "blue", peeling: "orange", "acne-breakout": "mauve", "shadow-grey": "black",
};
const activeLabel = (a: string) => ACTIVES.find(([x]) => x === a)?.[1] ?? a;
const colorName = (c: string) => COLOR_NAMES[c.slice(6, -1)] ?? c;

export function ProductForm({ product, products, category, color, currentImage, replacement, onChangeReplacement, onSubmit, onClose }: {
  product: Product | null;
  products: Product[];
  /** Starting category for a new product. */
  category?: string;
  /** Current colour of an existing product. */
  color?: string;
  currentImage?: string;
  /** For a product that is out: what takes its place. */
  replacement?: string;
  onChangeReplacement?: () => void;
  onSubmit: (details: Details, runningLow: boolean, photo: Photo | null) => void;
  onClose: () => void;
}) {
  const [d, setD] = useState<Details>(product ? detailsOf(product) : { ...EMPTY, category: category ?? EMPTY.category });
  const [name, setName] = useState(product ? plainName(product) : "");
  const [big, setBig] = useState<number[]>(product ? parseName(product.name).flatMap((w, i) => (w.big ? [i] : [])) : [0]);
  const [low, setLow] = useState(!!product?.runningLow);
  const [photo, setPhoto] = useState<Photo | null>(null);
  /** Photo found online, waiting to be accepted. */
  const [offer, setOffer] = useState<Photo | null>(null);
  const [lookup, setLookup] = useState<{ text: string; busy?: boolean }>({ text: "" });
  const [picked, setPicked] = useState("");
  /** The brand's page had no ingredients: search for them even when editing. */
  const [searchNow, setSearchNow] = useState(false);
  const about = useRef("");
  const [imageError, setImageError] = useState("");
  const [error, setError] = useState("");

  // Only stored once picked, so opening and closing the form changes nothing.
  const tileColor = d.color ?? color ?? EMPTY.color!;

  const words = parseName(plainName({ name })).map((w, i) => ({ ...w, big: big.includes(i) }));
  const categories = [...new Set([...CATEGORY_ORDER, d.category])];
  /** What was typed or chosen by hand is never overwritten by a suggestion. */
  const touched = useRef(new Set<string>(product ? Object.entries(product).flatMap(([k, v]) => (v === "" ? [] : [k])) : category ? ["category"] : []));
  const set = (change: Partial<Details>) => {
    for (const k of Object.keys(change)) touched.current.add(k);
    setD((v) => ({ ...v, ...change }));
  };
  const flip = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

  const id = product?.id ?? 0;
  const asProduct = (details: Details): Product => ({ ...details, name, id, finished: false });
  const placeable = !product || canBePlaced(product.id);

  const offerUrl = useObjectUrl(offer?.square);
  const photoUrl = useObjectUrl(photo?.cropped);
  const preview = photoUrl ?? currentImage;

  async function pickImage(input: HTMLInputElement) {
    const f = input.files?.[0];
    if (!f) return;
    input.value = "";
    if (f.size > MAX_IMAGE_MB * 1_000_000) return setImageError(`Use an image under ${MAX_IMAGE_MB} MB.`);
    try {
      const made = await makePhoto(f);
      setPhoto(made);
      setOffer(null);
      setImageError(made.clean ? "" : "The background couldn’t be removed. A photo on a plain background works best.");
    } catch {
      setImageError("This picture can’t be read. Try a PNG or JPEG.");
    }
  }

  const ingredients = d.ingredients;
  function setInci(inci: string) {
    set({ ingredients: inci.trim() ? { actives: detectActives(inci, name).actives, inci, status: "web-partial", note: "Typed in the app." } : undefined });
  }
  const trace = ingredients?.inci ? detectActives(ingredients.inci, name).trace : [];
  const missing = ingredients?.inci ? missingFromList(name, ingredients.inci) : [];

  /** Bumped by each new pick, so a slow answer about another product is dropped. */
  const run = useRef(0);
  useEffect(() => () => { run.current++; }, []);

  async function takeFound(slug: string) {
    const mine = ++run.current;
    setPicked(slug);
    // A good photo from the brand's own page is kept.
    const keep = searchNow && offer?.clean;
    if (!keep) setOffer(null);
    setLookup({ text: "reading the ingredients…", busy: true });
    const res = await fetchProduct(slug);
    if (run.current !== mine) return;
    if ("failure" in res) return setLookup({ text: failureText(res.failure) });
    const { inci, url, image } = res.data;
    let next = d;
    if (inci) {
      const found: ProductIngredients = { actives: detectActives(inci, name).actives, inci, status: "web-complete", note: `Source: ${url}` };
      next = { ...d, ingredients: found };
      setD((v) => ({ ...v, ingredients: found }));
    }
    if (image && !keep) {
      const made = await fetch(image).then((r) => r.blob()).then(makePhoto).catch(() => null);
      if (run.current !== mine) return;
      setOffer(made);
    }
    if (!inci) return setLookup({ text: "That page has no ingredient list. Paste it below if you have the box." });
    await suggest(next, mine);
  }

  async function readPage(address: string) {
    const mine = ++run.current;
    setOffer(null);
    setPicked("");
    setSearchNow(false);
    setLookup({ text: "reading the brand’s page…", busy: true });
    const res = await fetchPage(address);
    if (run.current !== mine) return;
    if ("failure" in res) {
      setSearchNow(true);
      return setLookup({ text: res.failure === "unauthorized" ? failureText(res.failure) : "That page couldn’t be read. Searching by brand and name instead." });
    }
    const page = res.data;
    about.current = page.about ?? "";
    const newName = name.trim() || page.name;
    if (!name.trim()) setName(page.name);
    const next: Details = { ...d, url: page.url, brand: d.brand.trim() || page.brand };
    if (page.inci) {
      const inci = tidyInci(page.inci, products.flatMap((p) => p.ingredients?.inci ?? []));
      next.ingredients = { actives: detectActives(inci, newName).actives, inci, status: "verified", note: `Source: ${page.url}` };
      setPicked("brand");
    }
    setD((v) => ({ ...v, url: next.url, brand: v.brand.trim() || next.brand, ingredients: next.ingredients }));
    if (page.image) {
      const made = await fetch(page.image).then((r) => r.blob()).then(makePhoto).catch(() => null);
      if (run.current !== mine) return;
      setOffer(made);
    }
    if (!page.inci) {
      setSearchNow(true);
      return setLookup({ text: "The brand’s page doesn’t list the ingredients. Pick the product below to get them." });
    }
    await suggest(next, mine, newName);
  }

  async function suggest(details: Details, mine = ++run.current, called = name) {
    setLookup({ text: "working out how to use it…", busy: true });
    const res = await askSuggestion(suggestionRequest({ ...asProduct(details), name: called }, products, about.current));
    if (run.current !== mine) return;
    if ("failure" in res) return setLookup({ text: "No suggestions this time. You can fill in the rest yourself, or try again." });
    const { placements, ...fields } = readSuggestion(res.data.suggestion);
    const free = Object.fromEntries(Object.entries(fields).filter(([k]) => !touched.current.has(k)));
    setD((v) => {
      const merged = { ...v, ...free };
      if (!placeable || touched.current.has("placements")) return merged;
      return { ...merged, placements: allowedPlacements(asProduct(merged), placements, products) };
    });
    setLookup({ text: "Suggestions filled in below. Check them before adding." });
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const brand = d.brand.trim();
    if (!brand || !words.length) return setError("Brand and name are the only two it can’t do without.");
    if (offer) return setError("Choose what to do with the photo that was found.");
    const image = photo ? imageFileName(brand, name, products.map((p) => p.image)) : d.image;
    const { placements, ingredients: ing, ...rest } = d;
    const kept = placeable && placements ? allowedPlacements(asProduct(d), placements, products) : placements;
    onSubmit({ ...rest, ...(ing ? { ingredients: ing } : {}), ...(kept?.length ? { placements: kept } : {}), name: formatName(words), brand, image }, low, photo);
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
    <Sheet color={tileColor} label={product ? `Edit ${plainName(product)}` : "New product"} onClose={onClose}>
      <form className="mg-form" onSubmit={submit} noValidate>
        <div>
          <h1 className="mg-kicker">{product ? "edit product" : "new product"}</h1>
          <div role="radiogroup" aria-label="Colour" className="mg-colors">
            {productColors.map((c) => (
              <label key={c} style={{ background: c }} title={colorName(c)}>
                <input type="radio" name="color" aria-label={colorName(c)} checked={c === tileColor} onChange={() => set({ color: c })} />
              </label>
            ))}
          </div>
          <div className="mg-page-link">
            <label className="mg-line">
              <span>product page on the brand’s site (optional, the surest way to get the right one)</span>
              <input type="url" value={d.url} placeholder="https://" onChange={(e) => set({ url: e.target.value })}
                onPaste={(e) => { const link = e.clipboardData.getData("text").trim(); if (/^https:\/\/\S+$/.test(link)) { e.preventDefault(); set({ url: link }); readPage(link); } }} />
            </label>
            {/^https:\/\/\S+\.\S+/.test(d.url) && !lookup.busy && <button type="button" className="mg-text-btn" onClick={() => readPage(d.url.trim())}>read page</button>}
          </div>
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

        <div className="mg-box mg-found">
          <ProductSearch text={`${d.brand.trim()} ${name.trim()}`.trim()} ready={!!d.brand.trim() && name.trim().length > 2} auto={!product || searchNow} paused={!!lookup.busy} picked={picked} onPick={takeFound} />
          <p role="status" className="mg-found-status">{lookup.text}</p>
          {missing.length > 0 && <p role="alert" className="mg-warn">The name mentions {missing.map(activeLabel).join(" and ")}, but the ingredient list doesn’t have it. This may be another product.</p>}
          {offer && (
            <div className="mg-offer">
              <img src={offerUrl} alt="Photo found online" style={{ background: tileColor }} />
              <div>
                <span className="mg-label">is this the one?</span>
                {!offer.clean && <p>The background couldn’t be removed.</p>}
                <div className="mg-row">
                  <button type="button" className="mg-btn" onClick={() => { setPhoto(offer); setOffer(null); setImageError(""); }}>use this photo</button>
                  <label className="mg-btn ghost mg-upload">upload another<input type="file" accept="image/*" onChange={(e) => pickImage(e.target)} /></label>
                  <button type="button" className="mg-text-btn" onClick={() => setOffer(null)}>no photo</button>
                </div>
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

        {placeable && (
          <RoutinePicker product={asProduct(d)} products={products} placements={d.placements ?? []} onChange={(placements: Placement[]) => set({ placements })} />
        )}

        <div>
          <label className="mg-box mg-between mg-file">
            {preview && <img src={preview} alt="Current photo" />}
            <span><strong>photo</strong> (the background is removed)</span>
            <input type="file" accept="image/*" onChange={(e) => pickImage(e.target)} />
          </label>
          {imageError && <p role="alert" className="mg-form-msg">{imageError}</p>}
        </div>

        <details>
          <summary>ingredients{ingredients ? ` · ${ingredients.actives.length ? ingredients.actives.map(activeLabel).join(", ") : "no strong actives"}` : " · unknown"}</summary>
          <label className="mg-line">
            <span>INCI list</span>
            <textarea rows={3} value={ingredients?.inci ?? ""} placeholder="found automatically, or paste it from the box" onChange={(e) => setInci(e.target.value)} />
          </label>
          {trace.length > 0 && <p className="mg-hint">{trace.join(", ")}: too far down the list to act as an exfoliant, so not counted.</p>}
          {ingredients && (
            <div className="mg-look">
              {group("actives used to check for clashes", ACTIVES.map(([a, label]) => chip(label, ingredients.actives.includes(a), () => set({ ingredients: { ...ingredients, actives: flip(ingredients.actives, a) } }))))}
            </div>
          )}
          {ingredients?.inci && !lookup.busy && <button type="button" className="mg-text-btn" onClick={() => suggest(d)}>suggest how to use it</button>}
        </details>

        <details>
          <summary>more details (optional)</summary>
          {MORE.map(([k, label]) => (
            <label key={k} className="mg-line">
              <span>{label}</span>
              <textarea rows={1} value={d[k]} onChange={(e) => set({ [k]: e.target.value })} />
            </label>
          ))}
        </details>

        <div>
          <button className="mg-cta">{product ? "done" : "add to shelf"}</button>
          <p role="status" className="mg-form-msg">{error}</p>
        </div>
      </form>
    </Sheet>
  );
}

function useObjectUrl(blob?: Blob): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!blob) return setUrl(undefined);
    const made = URL.createObjectURL(blob);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [blob]);
  return url;
}
