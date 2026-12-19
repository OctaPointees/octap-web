# Landing Page for OctaP

Vite + React + Tailwind v4 implementation of the **V4b Magenta Pulse** design
(`.kombai/canvas/octap_landing.canvas`). Each landing section is a component in `src/sections/`.

```bash
npm run dev:landing   # from the repo root, http://localhost:3000
```

The design uses its own magenta palette (`src/index.css`) and does not load the shared daisyUI `octap` theme.
Every claim on the page must match Core today: no sample partners, quotes or numbers. Links go to the console (`VITE_BUSINESS_URL`), the docs (`VITE_DOCS_URL`) and the member portal (`VITE_MEMBER_URL`).

`/plans` reads the plans from Core's public `GET /v1/license-plans` at `VITE_CORE_API_URL` (default `https://api.octap.biz`), so it always shows what the console sells. Locally, point it at a running Core, e.g. `VITE_CORE_API_URL=http://127.0.0.1:3000`. If Core can't be reached the page says so and offers a retry; it never falls back to prices written into the page.
