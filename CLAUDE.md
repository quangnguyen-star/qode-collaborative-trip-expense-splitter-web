# CLAUDE.md

Conventions for agents working in this repo.

- Keep the request logger: every HTTP request must log one JSON line with status and duration (Monitoring tab). It is marked `KEEP THIS` in the code, and the Build check fails without it. Health checks
  are logged too; never log request bodies, cookies, auth headers or query strings. If you add or
  replace the HTTP server, give it the same line.

## UI: use the design kit

- Read `DESIGN.md` before any UI work. Pick the layout that fits the product (DESIGN.md §1;
  a sidebar only for admin/business tools), then build screens from
  `apps/web/src/components/ui` (every shadcn/ui component is installed) and the example
  pages in `apps/web/src/examples`.
- Colours only from tokens (`bg-primary`, `text-muted-foreground`...), never `#hex`,
  `rgb()` or palette classes like `bg-blue-500`. The brand colour is one import in
  `apps/web/src/index.css`.
- Every data screen has loading, empty and error states (`components/layout/states.tsx`).
- The first UI ticket renames the app in `config/site.ts` (and `index.html`'s title):
  "Scaffold" never reaches a shipped page.
- Dates, prices and numbers go through `@/lib/format`; the signed-in user and Sign out go
  in the layout's `user` prop, not in the page body.
- `src/examples` is reference material and stays out of production; don't link to it.

