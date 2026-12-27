# frontend: SvelteKit single-page app

- `pnpm dev`: dev server. `/api`, `/mcp`, `/oauth` and `/.well-known` are proxied to `BACKEND_URL` (see
  `.env.example`), so an agent can sign in through it.
- `pnpm build`: static site in `build/`; `index.html` is served for every unknown path.
- `pnpm check`: types, lint and formatting.

The logo is imported from `../assets/`, so a build needs that folder too.

## Layout

- `routes/connect/` is where an agent that signs in sends the user. It needs a login too.
- `routes/(app)/` needs a login. `(app)/(tickets)/` keeps the board, list or waiting list behind
  the ticket popup, which has its own address, `/tickets/<key>`.
- The board holds its own columns while a card is dragged or a move is unanswered
  (`lib/features/tickets/boardMoves.svelte.ts`), so a refresh disturbs neither.
- What is shown is fetched again every few seconds (`lib/shared/api/resource.svelte.ts`). Text
  being edited is held apart from the fetched data, so a refresh never overwrites it.
- Markdown from agents is sanitised in `lib/features/tickets/markdown.ts`.

## shadcn-svelte

Components are in `src/lib/shared/components/ui/`. Add one with
`pnpm exec shadcn-svelte add <name>`, then `pnpm format`.

## Lint

`eslint.svelte-imports.js` lets `import-x/no-cycle` see the imports inside components.
