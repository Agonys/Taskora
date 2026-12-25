# frontend: SvelteKit single-page app

- `pnpm dev`: dev server. `/api` is proxied to `BACKEND_URL` (see `.env.example`).
- `pnpm build`: static site in `build/`; `index.html` is served for every unknown path.
- `pnpm check`: types, lint and formatting.

The logo is imported from `../assets/`, so a build needs that folder too.

## shadcn-svelte

Components are in `src/lib/shared/components/ui/`. Add one with
`pnpm exec shadcn-svelte add <name>`, then `pnpm format`.

## Lint

`eslint.svelte-imports.js` lets `import-x/no-cycle` see the imports inside components.
