// Persistent ingredient data for the products in App.tsx, keyed by product id.
//
// Why a separate file: the chat (and later the UI) should decide "can X and Y be
// used together?" from structured data, not from a 7B model's guess. Edit this
// file to add ingredients; nothing here is invented — see `status`.

/** Active ingredient families the compatibility rules (activeRules.ts) know about. */
export type ActiveId =
  | "salicylic-acid" // BHA
  | "exfoliating-acid" // AHA/BHA/PHA/LHA whose exact acid is not confirmed yet
  | "vitamin-c"
  | "niacinamide"
  | "hyaluronic-acid"
  | "panthenol"
  | "coenzyme-q10"
  | "uv-filters";

export type IngredientStatus =
  /** Taken from the app's own notes/product name only — confirm against the box. */
  | "from-app-notes"
  /** Actives found in partial web listings (retailers/INCI sites); versions differ by market — confirm against the box. */
  | "web-partial"
  /** `inci` was copied from the packaging or the brand site. */
  | "verified";

export type ProductIngredients = {
  /** Actives that matter for compatibility. Empty = no relevant actives known. */
  actives: ActiveId[];
  /** Full INCI list as printed on the product; null until someone copies it in. */
  inci: string | null;
  status: IngredientStatus;
  /** Free text: where the data came from, doubts, concentration if known. */
  note?: string;
};

export const PRODUCT_INGREDIENTS: Record<number, ProductIngredients> = {
  15: { actives: [], inci: null, status: "from-app-notes", note: "Gentle cleanser; no actives noted." },
  16: { actives: ["salicylic-acid"], inci: null, status: "from-app-notes", note: "Charcoal + salicylic acid (stated in the app)." },
  4: { actives: ["exfoliating-acid", "salicylic-acid"], inci: null, status: "web-partial", note: "Web sources disagree: LHA (capryloyl salicylic acid) / salicylic acid; a US listing also has glycolic acid. Versions differ by market." },
  5: { actives: ["exfoliating-acid", "salicylic-acid"], inci: null, status: "web-partial", note: "Partial listings: lactic acid, glycolic acid, salicylic acid (+ fragrance)." },
  2: { actives: ["niacinamide", "exfoliating-acid"], inci: null, status: "web-partial", note: "Listings: ~4% niacinamide, glycolic acid (AHA), tranexamic acid; one source also mentions vitamin C. Several versions exist." },
  3: { actives: ["exfoliating-acid", "salicylic-acid", "niacinamide"], inci: null, status: "web-partial", note: "Brand: tri-acid complex (salicylic, glycolic, LHA); one retailer also lists niacinamide. Formula was reformulated." },
  9: { actives: [], inci: null, status: "from-app-notes", note: "Spot treatment; actives not noted in the app." },
  19: { actives: [], inci: null, status: "from-app-notes", note: "Hydrocolloid patch." },
  8: { actives: ["panthenol"], inci: null, status: "from-app-notes", note: "'B5' in the product name." },
  6: { actives: ["coenzyme-q10"], inci: null, status: "from-app-notes", note: "'Q10' in the product name." },
  10: { actives: [], inci: null, status: "from-app-notes" },
  11: { actives: [], inci: null, status: "from-app-notes" },
  7: { actives: [], inci: null, status: "from-app-notes", note: "No incompatibilities noted." },
  14: { actives: ["vitamin-c", "hyaluronic-acid"], inci: null, status: "from-app-notes", note: "Vitamin C is stated in the app; web sources confirmed it only for the Vinergetic C+ SERUM (tetrahexyldecyl ascorbate), not this moisturizer — confirm on the box." },
  17: { actives: [], inci: null, status: "from-app-notes", note: "App states: no actives." },
  18: { actives: ["salicylic-acid", "niacinamide", "exfoliating-acid"], inci: null, status: "web-partial", note: "App states salicylic acid + niacinamide; an older listing also mentions exfoliants. Versions differ." },
  12: { actives: [], inci: null, status: "from-app-notes" },
  13: { actives: ["uv-filters"], inci: null, status: "from-app-notes", note: "SPF50 — always last step of the morning." },
};
