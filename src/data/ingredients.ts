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
  4: { actives: ["exfoliating-acid"], inci: 'ALCOHOL DENAT., *******, CAPRYLOYL SALICYLIC ACID, CITRIC ACID, DISODIUM EDTA, *******, PARFUM (FRAGRANCE), PROPYLENE GLYCOL, *******', status: "web-partial", note: "Visible: capryloyl salicylic acid (LHA) + citric acid; no glycolic/salicylic acid visible. 3 entries masked ('*******') in the source, so the list is incomplete. Source: pasted by the user from a web page." },
  5: { actives: ["exfoliating-acid", "salicylic-acid"], inci: 'ARACHIDYL ALCOHOL, *******, BEHENYL ALCOHOL, BHT, BISABOLOL, *******, CAUTERETS SPRING WATER (CAUTERETS AQUA), CETYL ALCOHOL, *******, DIMETHICONE, DISODIUM EDTA, GLYCERIN, *******, GLYCOLIC ACID, HELIANTHUS ANNUUS SEED OIL, LACTIC ACID, LINALOOL, PARFUM, PEG-100 STEARATE, POLYACRYLATE-13, *******, POLYMETHYL METHACRYLATE, POLYSORBATE 20, PPG-15 STEARYL ETHER, PROPYLENE GLYCOL, *******, SALICYLIC ACID, *******, SODIUM HYDROXIDE, SORBITAN ISOSTEARATE, TOCOPHEROL, WATER', status: "web-partial", note: "Visible: glycolic, lactic and salicylic acids. 7 entries masked ('*******') in the source, so the list is incomplete. Source: pasted by the user from a web page." },
  2: { actives: ["niacinamide", "vitamin-c"], inci: '2-MERCAPTONICOTINOYL GLYCINE, *******, AQUA/WATER/EAU, ARGININE, ASCORBYL GLUCOSIDE, *******, CAPRYLYL GLYCOL, CI 16035/RED 40, *******, CYSTOSEIRA TAMARISCIFOLIA EXTRACT, DIPOTASSIUM GLYCYRRHIZATE, GLYCERIN, *******, HYDROLYZED RICE PROTEIN, HYDROXYETHYL UREA, HYDROXYETHYLPIPERAZINE ETHANE SULFONIC ACID, NIACINAMIDE, PENTYLENE GLYCOL, PROPANEDIOL, SODIUM HYDROXIDE, *******, TRISODIUM ETHYLENEDIAMINE DISUCCINATE, XANTHAN GUM', status: "web-partial", note: "Visible: niacinamide, ascorbyl glucoside (vitamin C derivative), 2-mercaptonicotinoyl glycine. NO glycolic acid visible (earlier web claim was wrong for this version). HEPES is a buffer, not an exfoliant. 5 entries masked ('*******') in the source, so the list is incomplete. Source: pasted by the user from a web page." },
  3: { actives: ["exfoliating-acid", "salicylic-acid", "niacinamide"], inci: 'ALCOHOL DENAT., *******, BIOSACCHARIDE GUM-1, CAPRYLOYL SALICYLIC ACID, CITRIC ACID, *******, GLYCOLIC ACID, HYDROXYETHYLPIPERAZINE ETHANE SULFONIC ACID, *******, NIACINAMIDE, PARFUM/FRAGRANCE, PEG-30 GLYCERYL COCOATE, *******, PENTYLENE GLYCOL, PHYTIC ACID, POLYQUATERNIUM-10, PROPANEDIOL, SALICYLIC ACID, SODIUM HYDROXIDE', status: "web-partial", note: "Visible: capryloyl salicylic acid (LHA), glycolic acid, salicylic acid, niacinamide; phytic/citric acids are minor. 4 entries masked ('*******') in the source, so the list is incomplete. Source: pasted by the user from a web page." },
  9: { actives: [], inci: null, status: "from-app-notes", note: "Spot treatment; actives not noted in the app." },
  19: { actives: [], inci: null, status: "from-app-notes", note: "Hydrocolloid patch." },
  8: { actives: ["panthenol"], inci: null, status: "from-app-notes", note: "'B5' in the product name." },
  6: { actives: ["coenzyme-q10"], inci: null, status: "from-app-notes", note: "'Q10' in the product name." },
  10: { actives: [], inci: null, status: "from-app-notes" },
  11: { actives: [], inci: null, status: "from-app-notes" },
  7: { actives: [], inci: null, status: "from-app-notes", note: "No incompatibilities noted." },
  14: { actives: ["vitamin-c", "hyaluronic-acid"], inci: '1,2-HEXANEDIOL, *******, ARACHIDYL ALCOHOL, ARACHIDYL GLUCOSIDE, ASCORBYL TETRAISOPALMITATE, *******, BIOSACCHARIDE GUM-4, BUTYROSPERMUM PARKII (SHEA) BUTTER EXTRACT, *******, CAPRYLYL GLYCOL, CI 77491 (IRON OXIDES), CI 77891 (TITANIUM DIOXIDE), *******, COCO-CAPRYLATE/CAPRATE, GLYCERIN, HELIANTHUS ANNUUS (SUNFLOWER) SEED OIL, HEXYLDECANOL, HEXYLDECYL LAURATE, HEXYLDECYL STEARATE, HYDROGENATED LECITHIN, *******, METHYLPROPANEDIOL, PALMITIC ACID, PALMITOYL GRAPE SEED EXTRACT, PHENYLPROPANOL, *******, POLYACRYLATE CROSSPOLYMER-6, *******, POTASSIUM CETYL PHOSPHATE, POTASSIUM SORBATE, SHOREA ROBUSTA SEED BUTTER, SILICA, SODIUM HYALURONATE, SODIUM PHYTATE, *******, TOCOPHERYL ACETATE, XANTHAN GUM', status: "web-partial", note: "Visible: ascorbyl tetraisopalmitate (oil-soluble vitamin C derivative) and sodium hyaluronate — vitamin C confirmed for the moisturizer. 8 entries masked ('*******') in the source, so the list is incomplete. Source: pasted by the user from a web page." },
  17: { actives: [], inci: null, status: "from-app-notes", note: "App states: no actives." },
  18: { actives: ["salicylic-acid", "niacinamide", "exfoliating-acid"], inci: 'ACRYLATES/C10-30 ALKYL ACRYLATE CROSSPOLYMER, *******, AQUA/WATER/EAU, BUTYLENE GLYCOL, CAPRYLYL GLYCOL, *******, CITRIC ACID, CITRONELLOL, *******, CYMBOPOGON CITRATUS LEAF OIL, ENANTIA CHLORANTHA BARK EXTRACT, GERANIOL, *******, GLYCERYL STEARATE, HELIANTHUS ANNUUS (SUNFLOWER) SEED OIL, ISOSTEARYL ISOSTEARATE, LAVANDULA HYBRIDA OIL, LIMONENE, LINALOOL, MALTODEXTRIN, *******, MENTHA PIPERITA (PEPPERMINT) OIL, OLEANOLIC ACID, ORTHOSIPHON STAMINEUS EXTRACT, PALMITOYL GRAPE SEED EXTRACT, *******, PENTYLENE GLYCOL, *******, POTASSIUM SORBATE, ROSMARINUS OFFICINALIS LEAF OIL, SILICA, SODIUM BENZOATE, SODIUM CARBOXYMETHYL BETA-GLUCAN, SODIUM HYDROXIDE, *******, SQUALANE, TAPIOCA STARCH, TOCOPHEROL, VITIS VINIFERA (GRAPE) FRUIT WATER, *******, XANTHAN GUM', status: "web-partial", note: "UNRESOLVED: visible list has no salicylic acid or niacinamide (only citric and oleanolic acid), but the app says it has both and entries are masked. Check this list or the box. 9 entries masked ('*******') in the source, so the list is incomplete. Source: pasted by the user from a web page." },
  12: { actives: [], inci: null, status: "from-app-notes" },
  13: { actives: ["uv-filters"], inci: null, status: "from-app-notes", note: "SPF50 — always last step of the morning." },
};
