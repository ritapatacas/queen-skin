# Queen Skin

Personalized skincare routine reference app. **Live:** https://ritapatacas.github.io/queen-skin

Built with React 19 · TypeScript · Tailwind CSS v4 · Framer Motion · Vite

---

## What it does

- **Weekly schedule** — routine per day (Treatment / Peeling / Recovery / Blackheads)
- **Product grid** — hover to expand product image inline; state machine handles layout
- **Product detail** — application steps, timing, face zone diagram, tips, incompatibilities
- **Direct links** — `/?p=night`, `morning`, `products` or `more`
- **Manage products** (`/?p=management`) — mark products as out or back in stock, edit (swipe left on mobile) or add them; nothing is saved until "save". Finished products are substituted in every routine, checked against the compatibility rules (`src/data/substitution.ts`)
- **Adding a product** — brand and name are looked up on inkeedecoder.com (`api/lookup.ts`): ingredients, and a photo to accept or replace. The app detects the actives (`src/data/ingredients.ts`) and works out which routine positions are safe (`src/data/placement.ts`); Gemini (`api/suggest.ts`) only fills in texts and picks among those positions
- **15 products** across 8 categories from La Roche-Posay, Vichy, Bioderma, Galénic, Caudalie, CeraVe, Blooming Skin

## Development

```bash
pnpm install
pnpm dev
pnpm test        # Vitest
pnpm build       # → dist/
pnpm deploy      # build + push to gh-pages
```

`pnpm dev` has no `/api`, so looking up and saving products only work on Vercel (env vars: `ADMIN_PASSWORD`, `GITHUB_TOKEN`, `GEMINI_API_KEY`).

### Product images

Transparent PNGs named `brand-product.png`, the same file name in both folders of `public/products`. Photos added in the app are converted automatically (`src/manage/photo.ts`).

- `square/` — 500×500
- `cropped/` — 170×425; jars and other wide products are 300 px wide (older ones vary)
