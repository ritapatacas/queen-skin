// One product. Mobile: a row that uncovers "edit" when dragged left.
// Desktop: a square photo that shows its name and actions on hover or focus.
import { useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from "react";
import { plainName, type Product } from "../data/products";
import { parseName, routinesLabel } from "./edits";
import { Bottle, Pencil } from "./icons";

const START_PX = 8;
const OPEN_PX = 72;

export function ProductRow({ product, uses, color, image, isMobile, onToggle, onEdit }: {
  product: Product;
  /** Number of routines with this product. */
  uses: number;
  color: string;
  image?: string;
  isMobile: boolean;
  onToggle: () => void;
  onEdit: () => void;
}) {
  const drag = useRef<{ x: number; y: number; dx: number; on: boolean } | null>(null);
  const dragged = useRef(false);
  // Jars: their cropped photo fills its frame, so it is shown smaller to match the bottles.
  const [wide, setWide] = useState(false);
  const out = product.finished;
  const name = plainName(product);

  function down(e: PointerEvent) {
    dragged.current = false;
    if (!isMobile || !e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
    drag.current = { x: e.clientX, y: e.clientY, dx: 0, on: false };
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    const el = e.currentTarget;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = Math.abs(e.clientY - d.y);
    if (!d.on) {
      if (dy > START_PX && dy > Math.abs(dx)) {
        drag.current = null; // scrolling
        return;
      }
      if (dx > -START_PX) return;
      d.on = dragged.current = true;
      el.setPointerCapture(e.pointerId);
      el.style.transition = "none";
    }
    d.dx = Math.max(-el.offsetWidth / 2, Math.min(0, dx));
    el.style.transform = `translateX(${d.dx}px)`;
  }

  function end(e: PointerEvent<HTMLDivElement>, cancelled = false) {
    const d = drag.current;
    drag.current = null;
    if (!d?.on) return;
    e.currentTarget.style.transition = "";
    e.currentTarget.style.transform = "";
    if (!cancelled && d.dx < -OPEN_PX) onEdit();
  }

  /** A swipe that starts on the bottle must not also mark the product. */
  function swallowClick(e: MouseEvent) {
    if (!dragged.current) return;
    dragged.current = false;
    e.preventDefault();
    e.stopPropagation();
  }

  const chips = (
    <span className="mg-chips">
      <span className="mg-chip">{uses ? routinesLabel(uses) : "alternative"}</span>
      {product.runningLow && !out && <span className="mg-chip low">running low</span>}
    </span>
  );
  const mark = (
    <button type="button" className="mg-mark" onClick={onToggle} title={out ? "back in stock" : "mark as out"} aria-label={`${out ? "Back in stock" : "Mark as out"}: ${name}`}>
      <Bottle out={out} />
    </button>
  );
  const edit = (className: string, label?: string) => (
    <button type="button" className={className} onClick={onEdit} title="edit" aria-label={`Edit ${name}`}>
      <Pencil />{label}
    </button>
  );

  return (
    <li id={`product-${product.id}`} className={`mg-item${out ? " out" : ""}`} style={{ "--row": color } as CSSProperties}>
      {isMobile && edit("mg-under", "edit")}
      <div className="mg-slide" onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={(e) => end(e, true)} onClickCapture={swallowClick}>
        <div className="mg-photo-cell">
          {image ? (
            <img src={image} alt="" draggable={false} loading="lazy" onLoad={(e) => setWide(e.currentTarget.naturalWidth > e.currentTarget.naturalHeight)} className={wide ? "wide" : undefined} />
          ) : (
            <span>no photo yet</span>
          )}
        </div>
        <div className="mg-name-cell">
          <div className="mg-name-top">
            {chips}
            {isMobile ? mark : <div className="mg-tile-actions">{edit("mg-edit")}{mark}</div>}
          </div>
          <h2>{parseName(product.name).map((w, i) => <span key={i} className={w.big ? "big" : undefined}>{w.text}{" "}</span>)}</h2>
        </div>
      </div>
    </li>
  );
}
