# internal-guide

OctaP's internal guide: how-to pages for the team and for developers building on OctaP. It's public
on purpose: no sign-in and no call to Core, so a guide can be shared with a link. Don't put secrets,
customer data or anything that only staff may see in it.

The first category is **Developers**. Its first page, the home page, shows how to build a web app on
OctaP with a Claude Code session and the OctaP MCP server.

## Run it

```sh
npm run dev:internal-guide   # http://localhost:5200
npm run build -w @octap/internal-guide   # a static site in apps/internal-guide/dist
```

Pages live at `#/<category>/<slug>`, so any static host serves `dist` without rewrites.

## Add a page

1. Write it as Markdown (GitHub-flavored: tables, code blocks) in `src/content/<category>/<slug>.md`.
   Start at `##` headings: the page title comes from the registry. The `##` headings make the
   page's "On this page" list.
2. List it in `src/content/index.ts`, under its category, with a title and a one-line summary.
   A new category is one more entry in `CATEGORIES`.
