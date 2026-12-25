# Backend

NestJS with SQLite through Drizzle. It will serve the API, the MCP endpoint and the web page; so
far it only has `GET /health`.

Commands run from `backend/`, after `pnpm install` at the root.

## Run

```sh
cp .env.example .env   # once; sets the database file
pnpm db:migrate        # creates or updates the database
pnpm dev               # rebuilds and restarts on changes
```

For a built copy: `pnpm build && pnpm start`. It listens on `127.0.0.1:3000` unless `HOST` or
`PORT` say otherwise. `GET /health` answers `{"status":"ok"}` when the database can be queried.

## Test

```sh
pnpm check    # types, lint, formatting and tests
pnpm test     # tests only
pnpm format   # fix formatting
```

Tests create their own temporary databases and need no `.env`.

## Migrate

1. Change the tables in `src/database/schema.ts`.
2. `pnpm db:generate` writes the migration to `drizzle/`. Read it, then commit it.
3. `pnpm db:migrate` applies what is missing to the database in `.env`.

Starting the app does not migrate. Migrations run with foreign keys off, because Drizzle wraps them
in a transaction where a migration can't turn them off itself; broken references are reported
afterwards.

## Layout

One folder in `src/` per feature. `common/` is shared by all. Lint lets another feature import only
a folder's `*.module.ts`, `*.service.ts` and `*.dto.ts`, and rejects import cycles.
