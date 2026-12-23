// Where a product added in the app goes in each routine. Only positions without clashes are offered.
import { plainName, type Placement, type Product } from "../data/products";
import { ingredientsKnown } from "../data/substitution";
import { routineChoices } from "./suggestion";

export function RoutinePicker({ product, products, placements, onChange }: {
  product: Product;
  products: Product[];
  placements: Placement[];
  onChange: (placements: Placement[]) => void;
}) {
  const nameOf = (id: number) => { const p = products.find((x) => x.id === id); return p ? plainName(p) : ""; };
  const choices = routineChoices(product, products);
  const change = (key: string, next: Placement | null) =>
    onChange([...placements.filter((p) => p.routine !== key), ...(next ? [next] : [])]);

  return (
    <div role="group" aria-label="Routines" className="mg-box">
      <div className="mg-label">routines</div>
      {!ingredientsKnown(product) && <p className="mg-hint">Ingredients unknown, so clashes can’t be checked.</p>}
      <ul className="mg-routines">
        {choices.map(({ key, title, timeOfDay, options, preset, blocked }) => {
          const saved = placements.find((p) => p.routine === key);
          const mine = saved && preset ? (options.some((o) => o.mode === saved.mode && o.ref === saved.ref) ? saved : { ...saved, ...preset }) : undefined;
          return (
            <li key={key}>
              <label>
                <input type="checkbox" checked={!!mine} disabled={!preset} onChange={(e) => change(key, e.target.checked && preset ? { routine: key, ...preset, note: "" } : null)} />
                <strong>{title.toLowerCase()}</strong> <small>{timeOfDay === "manha" ? "morning" : "night"}</small>
              </label>
              {blocked && <p className="mg-hint">{blocked}</p>}
              {mine && (
                <div className="mg-placement">
                  <select aria-label={`Position in ${title}`} value={`${mine.mode}:${mine.ref}`} onChange={(e) => {
                    const [mode, ref] = e.target.value.split(":");
                    change(key, { ...mine, mode: mode as Placement["mode"], ref: Number(ref) });
                  }}>
                    {options.map((o) => (
                      <option key={`${o.mode}:${o.ref}`} value={`${o.mode}:${o.ref}`}>{o.mode === "after" ? "after" : "alternative to"} {nameOf(o.ref)}</option>
                    ))}
                  </select>
                  <input aria-label={`Note in ${title}`} value={mine.note} placeholder="note (optional)" onChange={(e) => change(key, { ...mine, note: e.target.value })} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
