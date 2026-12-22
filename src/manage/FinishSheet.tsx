// Asked when a product is finished: what takes its place, and what that does to each routine.
import { useState } from "react";
import { plainName, type Product } from "../data/products";
import { BASE_ROUTINES } from "../data/routines";
import { changesFor, ingredientsKnown, similarProducts } from "../data/substitution";
import { withStock } from "./edits";
import { Sheet } from "./Sheet";

type Choice = number | null | undefined;

const timeLabel = (t: string) => (t === "manha" ? "morning" : "night");

export function FinishSheet({ product, initialChoice, products, color, imageOf, onConfirm, onAddNew, onClose }: {
  product: Product;
  initialChoice: Choice;
  products: Product[];
  color: string;
  imageOf: (p: Product) => string;
  onConfirm: (choice: Choice) => void;
  onAddNew: () => void;
  onClose: () => void;
}) {
  const [choice, setChoice] = useState<Choice>(initialChoice);
  const [showAll, setShowAll] = useState(false);

  // Compare against the routines as if this product were still in stock.
  const now = products.map((p) => (p.id === product.id ? withStock(p, "in") : p));
  const after = (c: Choice) => products.map((p) => (p.id === product.id ? withStock(p, "finished", c) : p));
  const changes = changesFor(product.id, BASE_ROUTINES, now, after(choice));

  const similar = similarProducts(product.id, products);
  const others = products
    .filter((p) => p.id !== product.id && !p.finished && !similar.includes(p))
    .sort((a, b) => Number(b.category === product.category) - Number(a.category === product.category));
  // With known equivalents, the rest of the category is noise (SPF is a "Moisturizer" too);
  // only add products the app knows nothing about, i.e. newly added ones.
  const sameCategory = others.filter((p) => p.category === product.category && (!similar.length || !ingredientsKnown(p.id)));
  const picked = typeof choice === "number" ? products.find((p) => p.id === choice) : undefined;
  const shown = [...similar, ...(showAll ? others : sameCategory)];
  if (picked && !shown.includes(picked)) shown.push(picked);

  const option = (value: Choice, title: string, detail: string, img?: string) => (
    <label key={String(value)} className="mg-option">
      <input type="radio" name="replacement" checked={choice === value} onChange={() => setChoice(value)} />
      <span className="mg-option-img">{img ? <img src={img} alt="" /> : <i className={`fa-solid ${value === null ? "fa-ban" : "fa-wand-magic-sparkles"}`} aria-hidden />}</span>
      <span className="mg-option-text">
        <strong>{title}</strong>
        <small>{detail}</small>
      </span>
      <i className="fa-solid fa-check mg-option-check" aria-hidden />
    </label>
  );

  return (
    <Sheet color={color} label={`Replace ${plainName(product)}`} onClose={onClose}>
      <p className="mg-eyebrow">Finished</p>
      <h2 className="mg-sheet-title">replace {plainName(product)}</h2>

      {changes.length === 0 ? (
        <p className="mg-text">No routine uses it right now, so nothing else changes.</p>
      ) : (
        <>
          <fieldset className="mg-options">
            <legend className="mg-eyebrow">What takes its place?</legend>
            {option(undefined, "Best match for each routine", similar.length ? "Picks a similar product that is safe in each one" : "Nothing you own does the same job yet")}
            {shown.map((p) => option(p.id, plainName(p), `${p.brand} · ${p.category}`, imageOf(p)))}
            {option(null, "Nothing", "Leave this step out")}
          </fieldset>
          <div className="mg-row">
            {!showAll && others.length > sameCategory.length && (
              <button type="button" className="mg-btn ghost" onClick={() => setShowAll(true)}>Show all products</button>
            )}
            <button type="button" className="mg-btn ghost" onClick={onAddNew}>
              <i className="fa-solid fa-plus" aria-hidden /> I bought a new one
            </button>
          </div>

          <h3 className="mg-eyebrow">Your routines after this</h3>
          <ul className="mg-changes" aria-live="polite">
            {changes.map(({ routine, outcome }) => (
              <li key={routine.title + routine.timeOfDay}>
                <span className="mg-change-routine">{routine.title.toLowerCase()} <small>{timeLabel(routine.timeOfDay)}</small></span>
                <span>
                  {outcome.product ? plainName(outcome.product) : "Step left out"}
                  {picked && outcome.product && outcome.product.id !== picked.id && <small>{plainName(picked)} is not suitable here</small>}
                  {outcome.result === "covered" && <small>Already used in this routine</small>}
                  {outcome.result === "none" && choice !== null && <small>Nothing you own is suitable here</small>}
                </span>
              </li>
            ))}
          </ul>
          {picked && !ingredientsKnown(picked.id) && (
            <p className="mg-notice">
              <i className="fa-solid fa-triangle-exclamation" aria-hidden /> The app doesn’t know the ingredients of {plainName(picked)}, so it can’t check for clashes. Look at the label before using it on acid nights.
            </p>
          )}
        </>
      )}

      <div className="mg-row mg-actions">
        <button type="button" className="mg-btn solid" onClick={() => onConfirm(choice)}>{product.finished ? "Update replacement" : "Mark as finished"}</button>
        <button type="button" className="mg-btn ghost" onClick={onClose}>Cancel</button>
      </div>
    </Sheet>
  );
}
