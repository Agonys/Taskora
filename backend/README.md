# Backend

NestJS with SQLite through Drizzle. It serves the web page's API under `/api`, the
[MCP endpoint](#connect-an-agent) and the built web page itself.

The copy in daily use runs in Docker instead: see [Running Taskora](../docs/running.md).

## Run

In a fresh clone, and after switching branches, run this at the repository's root:

```sh
pnpm setup-branch
```

It installs the packages as locked, creates `backend/.env` from the example if there is
none, and applies pending migrations to the database named there (by default
`backend/data/taskora.db`). It can be run again at any time. Stop the dev servers first.

Then start both, each in its own terminal:

```sh
pnpm --filter @taskora/backend dev    # rebuilds and restarts on changes
pnpm --filter @taskora/frontend dev
```

The other commands here run from `backend/`.

For a built copy: `pnpm build && pnpm start`. It listens on `127.0.0.1:3000` unless `HOST` or
`PORT` say otherwise. `GET /health` (or `/api/health`) answers `{"status":"ok"}` when the database
can be queried. The web page is served from `frontend/build`, or the folder in `WEB_ROOT`.

## API

`packages/api-client` holds the OpenAPI document and the types generated from it. After changing
the API, run `pnpm generate` there.

- Everything under `/api` except setup, login and health needs the session cookie from
  `POST /api/auth/login`, which lasts 30 days. The attachment routes also take an agent's token, or a [temporary one](#attached-files).
- The server answers only when called as `localhost`, `127.0.0.1` or `[::1]`, and refuses a request
  whose `Origin` is another address. A dev server that proxies `/api` must keep the `Host` header:
  in Vite write `'/api': { target: 'http://127.0.0.1:3000' }`, not the string shorthand, which
  changes it. The same goes for `/mcp`, `/oauth` and `/.well-known`.

- While there is no user, `POST /api/auth/setup` creates it with the given password and logs in.
  Afterwards it is refused.
- For a forgotten password, stop the dev server and run `pnpm reset-password`. It asks for a new one
  and logs out all browsers.

## Connect an agent

The MCP endpoint is `http://127.0.0.1:3000/mcp`, over Streamable HTTP. Every request needs a token,
which sets the agent's role and projects and signs what it writes. The agent gets one by
[signing in](../docs/spec.md#signing-in), or you create one in the web page. Use one per agent and
role, and never hand a worker the orchestrator's. See
[project access](../docs/spec.md#project-access).

To sign in with Claude Code, run this in the project the agent works in, then choose
**Authenticate** in `/mcp`. The name must differ per repository (see the
[README](../README.md#connect-an-agent-mcp)):

```sh
claude mcp add --transport http taskora-bil http://localhost:5173/mcp
```

That is the address of the frontend's dev server, which passes everything but the page on to the
backend. On port 3000 the page to approve on is there only after `pnpm --filter @taskora/frontend build`.

With a token, port 3000 is enough:

```sh
claude mcp add --transport http taskora-bil http://127.0.0.1:3000/mcp \
  --header "Authorization: Bearer <token>"
```

Other clients need the same address and header. Workers can use `list_projects`, `list_tickets`,
`get_ticket`, `add_comment`, `edit_comment`, `delete_comment` and `attachment_commands`; the other
tools refuse them. No agent can create a project: only you do, in the web page.

`ALLOW_IMPORT=true` adds two tools for the orchestrator, to
[import from another tracker](../docs/running.md#import-from-another-tracker).

### Attached files

Agents move files with curl, not through MCP. The `attachment_commands` tool gives them the commands
ready to run, with the right address and a temporary token, so there is nothing to set up:

```sh
curl -sS --fail-with-body -H 'Authorization: Bearer <temporary token>' \
  -F 'file=@screenshot.png' 'http://127.0.0.1:3000/api/tickets/BIL-1/attachments'
curl -sS --fail -H 'Authorization: Bearer <temporary token>' \
  -o screenshot.png 'http://127.0.0.1:3000/api/tickets/BIL-1/attachments/1'
```

The temporary token only uploads and downloads the files of that one ticket. It acts with the role
name and project access of the agent that asked for it, lasts 10 minutes, and stops working when that agent's token
is revoked or the server restarts. A token created by hand works on the attachment routes too, for
scripts; the access token of an agent that signed in doesn't.

Each project has [upload limits](../docs/spec.md#upload-limits), which these commands keep to as
well. With `--fail-with-body`, curl prints the refusal, which names the limit and its value.

### Signing in

| Route                                                                                          | Does                                             |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `GET /.well-known/oauth-protected-resource/mcp`, `GET /.well-known/oauth-authorization-server` | tell a client where to go                        |
| `/connect`                                                                                     | the page that asks the user, part of the web app |
| `GET /api/connections/request`, `POST /api/connections`                                        | what that page asks and sends; web session only  |
| `POST /oauth/register`, `/oauth/token`, `/oauth/revoke`                                        | for clients, without the user                    |

All addresses follow the `Host` a client calls, because Docker publishes another port than the server
listens on. The code is in `src/oauth`: `AuthorizationService` for the user's decision,
`ClientsService` for who asks, `OAuthTokensService` for the tokens. The connection itself is a row
in `tokens`.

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

Migrations only go forwards. On a branch with fewer of them, the database keeps the newer tables
and columns, which older code may not work with. A migration generated before the newest one
already applied, such as one from another branch, is skipped without a message. Deleting the
development database and migrating again fixes both, and loses what is in it.

Starting the app does not migrate; only the Docker container does, through `dist/start.js`. Migrations run with foreign keys off, because Drizzle wraps them
in a transaction where a migration can't turn them off itself; broken references are reported
afterwards.

## Layout

One folder in `src/` per feature. `common/` is shared by all. Lint lets another feature import only
a folder's `*.module.ts`, `*.service.ts` and `*.dto.ts`, and rejects import cycles. A
`*.schema.ts` can only be imported by other schema files, for foreign keys.

`ticket-views` reads a ticket or a list with what belongs to it (relations, attachments,
comments, history, waiting filter); it is what `get_ticket` and `list_tickets` should call. Changes go to
`tickets`, `comments` and `relations`. `auth` holds the web page's login, and `http` what applies
to every request.

Project access is enforced in `ProjectsService`: its look-ups take the `Actor` and find only the
projects in `actor.projectAccess`. Reach projects and tickets through them. What reads by ticket id,
such as relations and history, has to leave out the other side of a link itself.

Tests start the whole app on a temporary database with `src/testApp.ts`.
