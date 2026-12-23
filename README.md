# Sumit Sharma — portfolio

Plain HTML, CSS and JavaScript (ES modules) + Three.js. No framework.
Sources live in `js/` and `css/`; `bun run build` (esbuild) bundles them
into `dist/` (one entry + shared chunks per page, one minified stylesheet
per page, Three.js kept external on jsDelivr). Commit `dist/` together
with source changes — CI fails when `dist/` is stale. GitHub Pages serves
the repository root, including `dist/`.

## Run

```bash
bun install
bun run build
python3 -m http.server 7778
```

Pages: `/` (home), `/contact/` (contact), `/404.html` (not found).

## Performance budgets

`bun run check` enforces per-file size budgets on `dist/` (see
`scripts/check-budgets.mjs`) and runs in CI on every push.
Three.js 0.187.0 loads from the jsDelivr CDN through the import map in
`index.html` (home only); everything else is local.

## Layout

- `index.html`, `contact/index.html`, `404.html` — page entries (same URLs,
  same pre-paint theme script, same metadata as the originals)
- `css/` — design tokens, reset/base, then one stylesheet per original
  CSS module with prefixed class names
- `js/main.js`, `js/app.js`, `js/store.js`, `js/router.js` — boot, app
  shell, observable stores, hash-scroll helper
- `js/components/`, `js/layouts/`, `js/routes/` — DOM factories returning
  `{ el, destroy }`
- `js/three/` — displacement sphere (custom Phong shaders) and procedural
  MacBook, plus scene disposal helpers
- `assets/` — fonts, icons sprite, terminal texture, favicons, manifest
- `robots.txt`, `sitemap.xml`, `favicon.ico`, `.well-known/security.txt` live
  at the repository root: crawlers and browsers fetch those paths from the
  web root, not from `/assets/`. `.nojekyll` keeps GitHub Pages from running
  Jekyll, which would ignore the `.well-known/` directory
