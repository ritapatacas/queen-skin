// Ingredient data model. The data itself is stored with each product in products.json.
//
// The chat and the routines decide "can X and Y be used together?" from this structured
// data, not from a model's guess. Nothing in it is invented — see `status`.

/** Active ingredient families the compatibility rules (activeRules.ts) know about. */
export const ACTIVES = [
  ["salicylic-acid", "salicylic acid"], // BHA
  ["exfoliating-acid", "other exfoliating acid"], // AHA/PHA/LHA, or an acid not confirmed yet
  ["retinoid", "retinoid"],
  ["benzoyl-peroxide", "benzoyl peroxide"],
  ["vitamin-c", "vitamin C"],
  ["niacinamide", "niacinamide"],
  ["hyaluronic-acid", "hyaluronic acid"],
  ["panthenol", "panthenol"],
  ["coenzyme-q10", "coenzyme Q10"],
  ["uv-filters", "UV filters"],
] as const;

export type ActiveId = (typeof ACTIVES)[number][0];

export type IngredientStatus =
  /** Taken from the app's own notes/product name only — confirm against the box. */
  | "from-app-notes"
  /** Actives found in partial web listings (retailers/INCI sites); versions differ by market — confirm against the box. */
  | "web-partial"
  /** Full INCI with no masked entries, copied from a web page — not yet checked against the box. */
  | "web-complete"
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

/**
 * Ingredients normally used at 1% or less. INCI lists go by quantity down to 1%, so an
 * acid listed after one of these is there as a preservative or pH adjuster.
 */
const LOW_DOSE = /^(phenoxyethanol|xanthan gum|carbomer|(di|tri|tetra)sodium edta|sodium hyaluronate|tocopherol|parfum|fragrance|ethylhexylglycerin|chlorphenesin|sodium benzoate|potassium sorbate|bht)\b/;

const ACID = /^(glycolic|lactic|mandelic|malic|tartaric|lactobionic) acid\b|^gluconolactone\b/;
const RETINOID = /^(retinol|retinal|retinaldehyde|retinyl|hydroxypinacolone retinoate|adapalene|tretinoin)\b/;
const VITAMIN_C = /^((sodium|magnesium) ascorbyl phosphate|ascorbyl (glucoside|tetraisopalmitate|methylsilanol pectinate)|(3-o-)?ethyl ascorbic acid|tetrahexyldecyl ascorbate)\b/;
const UV_FILTER = /^(butyl methoxydibenzoylmethane|avobenzone|octocrylene|homosalate|ethylhexyl (salicylate|triazone|methoxycinnamate)|bis-ethylhexyloxyphenol|methylene bis-benzotriazolyl|diethylamino hydroxybenzoyl|drometrizole trisiloxane|terephthalylidene dicamphor|diethylhexyl butamido triazone|phenylbenzimidazole sulfonic acid)/;

/** Splits an INCI list; commas inside a name ("1,2-Hexanediol") are kept. */
export const splitInci = (inci: string) => inci.split(/,(?!\d)|[;\n]/).map((s) => s.trim()).filter(Boolean);

/** `trace`: acids found too far down the list to act as exfoliants. */
export function detectActives(inci: string): { actives: ActiveId[]; trace: string[] } {
  const found = new Set<ActiveId>();
  const trace: string[] = [];
  let lowDose = false;
  splitInci(inci).forEach((original, i) => {
    const name = original.normalize("NFD").replace(/[\u0300-\u036f\u200b]/g, "").toLowerCase();
    const strong = (id: ActiveId) => (lowDose ? trace.push(original) : found.add(id));
    // LHA works well below 1% and is never a preservative, so its position does not matter.
    if (/^capryloyl salicylic acid\b/.test(name)) found.add("exfoliating-acid");
    else if (/^(salicylic acid|betaine salicylate)\b/.test(name)) strong("salicylic-acid");
    else if (ACID.test(name)) strong("exfoliating-acid");
    else if (RETINOID.test(name)) found.add("retinoid");
    else if (/^benzoyl peroxide\b/.test(name)) found.add("benzoyl-peroxide");
    else if (VITAMIN_C.test(name)) found.add("vitamin-c");
    else if (/^ascorbic acid\b/.test(name)) strong("vitamin-c");
    else if (/^niacinamide\b/.test(name)) found.add("niacinamide");
    else if (/^(sodium hyaluronate|hyaluronic acid|hydrolyzed hyaluronic acid)\b/.test(name)) found.add("hyaluronic-acid");
    else if (/^(d-)?panthenol\b/.test(name)) found.add("panthenol");
    else if (/^ubiquinone\b/.test(name)) found.add("coenzyme-q10");
    // Titanium dioxide and zinc oxide lower down are only pigments.
    else if (UV_FILTER.test(name) || (i < 10 && !lowDose && /titanium dioxide|zinc oxide/.test(name))) found.add("uv-filters");
    if (LOW_DOSE.test(name)) lowDose = true;
  });
  return { actives: ACTIVES.map(([id]) => id).filter((id) => found.has(id)), trace };
}
