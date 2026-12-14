# Landing Page for OctaP

Vite + React + Tailwind v4 implementation of the **V4b Magenta Pulse** design
(`.kombai/canvas/octap_landing.canvas`). Each landing section is a component in `src/sections/`.

```bash
npm run dev:landing   # from the repo root, http://localhost:3000
```

The design uses its own magenta palette (`src/index.css`) and does not load the shared daisyUI `octap` theme.
Every claim on the page must match Core today: no sample partners, quotes or numbers. Links go to the console (`VITE_BUSINESS_URL`), the docs (`VITE_DOCS_URL`) and the member portal (`VITE_MEMBER_URL`).
