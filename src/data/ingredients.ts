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

export const PRODUCT_INGREDIENTS: Record<number, ProductIngredients> = {
  15: { actives: [], inci: null, status: "from-app-notes", note: "Gentle cleanser; no actives noted." },
  16: { actives: ["salicylic-acid"], inci: null, status: "from-app-notes", note: "Charcoal + salicylic acid (stated in the app)." },
  4: { actives: ["exfoliating-acid"], inci: 'Aqua/Water/Eau, Alcohol Denat, Glycerin, Sodium Citrate, Propylene Glycol, Disodium EDTA, Capryloyl Salicylic Acid, Citric Acid, Parfum/Fragrance', status: "web-complete", note: "Full list (9 entries), consistent with the earlier partial one. Only exfoliant is capryloyl salicylic acid (LHA); no salicylic or glycolic acid. A US 'Effaclar Clarifying Lotion' is a different market version that ALSO has salicylic acid — do not assume the PT product has it. Source: inkeedecoder.com (formerly INCIDecoder), user-uploaded 2019." },
  5: { actives: ["exfoliating-acid", "salicylic-acid"], inci: 'Water (Aqua), Glycerin, Cauterets Spring Water (Cauterets Aqua), Lactic Acid, Propylene Glycol, PPG-15 Stearyl Ether, Coco-Caprylate/Caprate, Glycolic Acid, Polymethyl Methacrylate, Propylene Glycol Ceteth-3 Acetate, Cetyl Alcohol, Glyceryl Stearate, Sodium Hydroxide, Arachidyl Alcohol, Polyacrylate-13, Butyrospermum Parkii Butter, PEG-100 Stearate, Arachidyl Glucoside, Behenyl Alcohol, BHT, Bisabolol, Dimethicone, Disodium EDTA, Fragrance (Parfum), Helianthus Annuus Seed Oil, Linalool, Polyisobutene, Polysorbate 20, Salicylic Acid, Sodium Chloride, Sorbitan Isostearate, Tocopherol', status: "web-complete", note: 'Full list, nothing masked. Lactic acid (4th), glycolic acid and salicylic acid — three exfoliating acids. Source: pasted by the user from a web page.' },
  2: { actives: ["niacinamide", "vitamin-c", "exfoliating-acid"], inci: 'Aqua/Water/Eau, Niacinamide, Butylene Glycol, Hydroxyethylpiperazine Ethane Sulfonic Acid, Glycerin, Pentylene Glycol, Propanediol, Hydroxyethyl Urea, Glycolic Acid, Arginine, Tranexamic Acid, Hydrolyzed Rice Protein, Allantoin, Citric Acid, Cystoseira Tamariscifolia Extract, Sodium Hydroxide, Trisodium Ethylenediamine Disuccinate, 2-Mercaptonicotinoyl Glycine, Ascorbyl Glucoside, Dipotassium Glycyrrhizate, Caprylyl Glycol, Xanthan Gum, Ci 16035/Red 40', status: "web-complete", note: 'Full list, nothing masked. CORRECTS an earlier note: it DOES contain glycolic acid (AHA) — the previous partial list had that entry masked. Also niacinamide, ascorbyl glucoside (vitamin C derivative) and tranexamic acid. HEPES is a buffer. Source: pasted by the user from a web page.' },
  3: { actives: ["exfoliating-acid", "salicylic-acid", "niacinamide"], inci: 'AQUA / WATER / EAU, ALCOHOL DENAT., PROPANEDIOL, GLYCOLIC ACID, NIACINAMIDE, DIMETHYL ISOSORBIDE, PENTYLENE GLYCOL, SALICYLIC ACID, SODIUM HYDROXIDE, PEG-60 HYDROGENATED CASTOR OIL, HYDROXYETHYLPIPERAZINE ETHANE SULFONIC ACID, CITRIC ACID, PEG-30 GLYCERYL COCOATE, CAPRYLOYL SALICYLIC ACID, BIOSACCHARIDE GUM-1, MALTODEXTRIN, PHYTIC ACID, POLYQUATERNIUM-10, PARFUM / FRAGRANCE', status: "web-complete", note: 'Full list, nothing masked. Glycolic acid (4th), niacinamide, salicylic acid, capryloyl salicylic acid (LHA). Contains alcohol denat. and fragrance. Source: pasted by the user from a web page.' },
  9: { actives: [], inci: null, status: "from-app-notes", note: "Spot treatment; actives not noted in the app." },
  19: { actives: [], inci: null, status: "from-app-notes", note: "Hydrocolloid patch." },
  8: { actives: ["panthenol"], inci: null, status: "from-app-notes", note: "'B5' in the product name." },
  6: { actives: ["coenzyme-q10"], inci: null, status: "from-app-notes", note: "'Q10' in the product name." },
  10: { actives: [], inci: null, status: "from-app-notes" },
  11: { actives: [], inci: null, status: "from-app-notes" },
  7: { actives: [], inci: null, status: "from-app-notes", note: "No incompatibilities noted." },
  14: { actives: ["vitamin-c", "hyaluronic-acid"], inci: 'Aqua/Water/Eau, Coco-Caprylate/Caprate, Glycerin, Silica, Hexyldecanol, Hexyldecyl Laurate, Hexyldecyl Stearate, Shorea Robusta Seed Butter, Butyrospermum Parkii (Shea) Butter Extract, Methylpropanediol, Arachidyl Alcohol, Palmitoyl Grape Seed Extract, C12-16 Alcohols, Polyacrylate Crosspolymer-6, Behenyl Alcohol, Potassium Cetyl Phosphate, Ci 77891 (Titanium Dioxide), Ascorbyl Tetraisopalmitate, Arachidyl Glucoside, Hydrogenated Lecithin, Lauryl Glucoside, Palmitic Acid, Polyglyceryl-2 Dipolyhydroxystearate, Caprylyl Glycol, Xanthan Gum, Helianthus Annuus (Sunflower) Seed Oil, Tocopheryl Acetate, Potassium Sorbate, Tocopherol, Sodium Hyaluronate, Citric Acid, Phenylpropanol, Picea Abies Wood Extract, 1,2-Hexanediol, Sodium Phytate, Ci 77491 (Iron Oxides), Biosaccharide Gum-4', status: "web-complete", note: 'Full list, nothing masked. Vitamin C = ascorbyl tetraisopalmitate (oil-soluble derivative, milder than L-ascorbic acid). Hyaluronic acid = sodium hyaluronate. No exfoliating acids (citric acid is a pH adjuster, palmitic acid a fatty acid). Source: pasted by the user from a web page.' },
  17: { actives: [], inci: null, status: "from-app-notes", note: "App states: no actives." },
  18: { actives: [], inci: 'Aqua/Water/Eau, Butylene Glycol, Coco-Caprylate/Caprate, Vitis Vinifera (Grape) Fruit Water, Silica, Squalane, Glycerin, Tapioca Starch, Glyceryl Stearate, Isostearyl Isostearate, Palmitoyl Grape Seed Extract, Alcohol Denat, Acrylates/C10-30 Alkyl Acrylate Crosspolymer, Caprylyl Glycol, Xanthan Gum, Enantia Chlorantha Bark Extract, Pentylene Glycol, Potassium Cetyl Phosphate, Vitis Vinifera (Grape) Juice, Tocopherol, Helianthus Annuus (Sunflower) Seed Oil, Sodium Phytate, Citric Acid, Pelargonium Graveolens Flower Oil, Sodium Hydroxide, Sodium Carboxymethyl Beta-Glucan, Mentha Piperita (Peppermint) Oil, Citral, Cymbopogon Citratus Leaf Oil, Sodium Benzoate, Rosmarinus Officinalis (Rosemary) Leaf Oil, Citronellol, Maltodextrin, Orthosiphon Stamineus Extract, Potassium Sorbate, Lavandula Hybrida Oil, Melissa Officinalis Leaf Oil, Oleanolic Acid, Geraniol, Linalool, Limonene', status: "web-complete", note: "Full list, nothing masked ('Moisturizing Mattifying Fluid' version). It has NO salicylic acid and NO niacinamide, contrary to the app's old description. Only citric acid (pH) and oleanolic acid (plant extract, not a chemical exfoliant); contains alcohol denat. and essential oils/fragrance allergens. A different 'Skin Perfecting Mattifying Fluid' version (inkeedecoder.com, 2020) has niacinamide (10th) but also no salicylic acid. Which version she owns is unknown. src/App.tsx text was corrected to match. The explicit avoid-notes in activeRules.ts still apply as a precaution. Sources: lists pasted by the user and read from inkeedecoder.com (formerly INCIDecoder)." },
  12: { actives: [], inci: null, status: "from-app-notes" },
  13: { actives: ["uv-filters"], inci: null, status: "from-app-notes", note: "SPF50 — always last step of the morning." },
};
