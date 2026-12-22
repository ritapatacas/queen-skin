const PENCIL = "M15.6 3.9l4.5 4.5L8.7 19.8 3 21l1.2-5.7zM17 2.5l1-1a2 2 0 0 1 2.8 0l1.7 1.7a2 2 0 0 1 0 2.8l-1 1z";
const BOTTLE = "M10 2.5h4v4h-4zM9 6.5h6c1.7 1 2.5 2.3 2.5 4V20a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 20v-9.5c0-1.7.8-3 2.5-4z";

export const Pencil = () => (
  <svg aria-hidden viewBox="0 0 24 24" fill="currentColor"><path d={PENCIL} /></svg>
);

/** Struck through: mark as out. With a plus: back in stock. */
export const Bottle = ({ out }: { out: boolean }) => (
  <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d={BOTTLE} />
    <path d={out ? "M12 11v6M9 14h6" : "M3 4l18 17"} />
  </svg>
);

export const Plus = () => (
  <svg aria-hidden width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round"><path d="M14 4v20M4 14h20" /></svg>
);
