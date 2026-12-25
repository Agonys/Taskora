# Backend

NestJS with SQLite through Drizzle. It will serve the API, the MCP endpoint and the web page; so
far it has the services, the [MCP endpoint](#connect-an-agent) and `GET /health`.

Commands run from `backend/`, after `pnpm install` at the root.

## Run

```sh
cp .env.example .env   # once; then set DEFAULT_USER_PASSWORD
pnpm db:migrate        # creates or updates the database
pnpm dev               # rebuilds and restarts on changes
```

For a built copy: `pnpm build && pnpm start`. It listens on `127.0.0.1:3000` unless `HOST` or
`PORT` say otherwise. `GET /health` answers `{"status":"ok"}` when the database can be queried.

## Connect an agent

The MCP endpoint is `http://127.0.0.1:3000/mcp`, over Streamable HTTP. Every request needs a token,
which sets the agent's role and signs what it writes. Create one per agent and role in the web page
(not built yet), and never hand a worker the orchestrator's.

For Claude Code, run this in the project the agent works in:

```sh
claude mcp add --transport http taskora http://127.0.0.1:3000/mcp \
  --header "Authorization: Bearer <token>"
```

Other clients need the same address and header. Workers can use `list_projects`, `list_tickets`,
`get_ticket` and `add_comment`; the other tools refuse them.

## Test

```sh
pnpm check    # types, lint, formatting and tests
pnpm test     # tests only
pnpm format   # fix formatting
```

Tests create their own temporary databases and need no `.env`.

## Migrate

1. Change the tables in a `src/<feature>/<feature>.schema.ts`.
2. `pnpm db:generate` writes the migration to `drizzle/`. Read it, then commit it.
3. `pnpm db:migrate` applies what is missing to the database in `.env`.

Starting the app does not migrate. Migrations run with foreign keys off, because Drizzle wraps them
in a transaction where a migration can't turn them off itself; broken references are reported
afterwards.

## Layout

One folder in `src/` per feature. `common/` is shared by all. Lint lets another feature import only
a folder's `*.module.ts`, `*.service.ts` and `*.dto.ts`, and rejects import cycles. A
`*.schema.ts` can only be imported by other schema files, for foreign keys.

`ticket-views` reads a ticket or a list with what belongs to it (relations, comments, history,
waiting filter); it is what `get_ticket` and `list_tickets` should call. Changes go to
`tickets`, `comments` and `relations`.

Tests start the whole app on a temporary database with `src/testApp.ts`.
