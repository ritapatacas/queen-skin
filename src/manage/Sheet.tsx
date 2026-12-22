import { useEffect, useRef, type ReactNode } from "react";

/** Full-height panel over the page. Native dialog: focus stays inside, Esc closes. */
export function Sheet({ color, label, onClose, children }: { color: string; label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    // Sheets can stack, so put back whatever was there.
    const { overflow } = document.documentElement.style;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = overflow;
    };
  }, []);
  return (
    <dialog ref={ref} className="mg-sheet" style={{ background: `linear-gradient(rgba(0,0,0,0.28), rgba(0,0,0,0.28)), ${color}` }} aria-label={label} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <button type="button" className="mg-close" onClick={onClose} aria-label="Close">
        <i className="fa-solid fa-xmark" aria-hidden />
      </button>
      <div className="mg-sheet-body">{children}</div>
    </dialog>
  );
}
