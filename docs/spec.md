# Taskora spec

A small self-hosted ticket board that AI agents run through MCP, with a web page for the user to
watch and steer. It serves several projects from one install.

**Version 1:** projects, tickets, statuses, dates, comments, relations, activity history, a
"waiting on you" list, MCP server, board view and list view.

**Version 1.1:** attachments.

**Not planned:** calendar (until missed), sprints, estimates, time tracking, notifications, custom
fields, public sign-up, expiring claims.

## Records

| Record | Fields |
| --- | --- |
| User | name, password hash; one default user in version 1 |
| Token | user, name, role (orchestrator, worker), token hash |
| Project | user, name, key prefix (`BIL`), archived |
| Ticket | key (`BIL-12`), title, description (Markdown), status, priority, labels, due date (optional), branch, thread link, version, created_at, updated_at, started_at, completed_at, deleted_at |
| Comment | ticket, author, body (Markdown), needs user, resolves, created_at |
| Relation | from ticket, to ticket, type |
| Activity | ticket, user or token, field, old value, new value, created_at |

Ticket keys count up per project and are never reused. Relation types: `parent` (one per ticket),
`blocks`, `related`. Cycles in `parent` and `blocks` are rejected.

The server sets the timestamps: `started_at` on the first move to `In Progress`, `completed_at` on
a move to `Done`, cleared if the ticket is reopened.

The one exception is [importing](running.md#import-from-another-tracker) from another tracker: while
the server runs with `ALLOW_IMPORT=true`, an orchestrator can give a new ticket its old number and
timestamps, and a comment its old date and author name.

Changing a title or description needs the ticket's current `version`; a stale one is refused, so
one writer can't silently erase another's text. Other fields need no version.

A project's key prefix is unique and never changes.

## Statuses and roles

`Backlog` → `Todo` → `In Progress` → `To Review` → `Done`, or `Canceled`.

- The **orchestrator** acts as the user: same rights over projects and tickets, including every
  status and delete. History shows which of the two made a change.
- **Workers** can only use `list_projects`, `list_tickets`, `get_ticket` and `add_comment`.
- Each role has its own token, and a worker must never be handed the orchestrator's. Roles stop
  mistakes; they don't stop an agent that has a shell and goes looking for another token.
- Deleting moves a ticket to a trash it can be restored from.
- Passwords and tokens are managed only in the web page.

One user is created on first start; its first password comes from the setup configuration. Every
project and token belongs to a user, so adding users later needs no rework of the data.

## Waiting on you

One list of what needs the user: tickets in `To Review`, and tickets with an open question. This is
worked out from the comments, not stored on the ticket. A comment with `needs user` opens a
question; a later comment from the user, or one from the orchestrator with `resolves`, closes it.

A finished task gets a comment naming the check that ran, its result and the commit. This is a
habit, not enforced by the server.

## MCP

HTTP transport; each agent's token sets its role and is the author of what it writes.

| Tool | Input | Returns |
| --- | --- | --- |
| `list_projects` | none | keys and names |
| `create_project` | name, key prefix | key |
| `update_project` | key; new name, archived flag | key |
| `list_tickets` | project; optional status, label, text, waiting, trash, limit | key, title, status |
| `get_ticket` | key; optional comments and history | ticket with relations |
| `create_ticket` | project, title; optional fields | key |
| `update_ticket` | key and only the changed fields; version for title or description | key, status, version |
| `trash_ticket` | key | confirmation |
| `restore_ticket` | key | confirmation |
| `add_comment` | key, body, needs user or resolves flag | comment id |
| `link_tickets` | from, to, type, remove flag | confirmation |

With `ALLOW_IMPORT=true`, off by default, an orchestrator token is also offered:

| Tool | Input | Returns |
| --- | --- | --- |
| `import_ticket` | as `create_ticket`, created at; optional number, updated, started and completed at | key |
| `import_comment` | key, body, created at; optional author name | comment id |

Keep answers small: lists carry no descriptions or comments and default to 20 rows, writes answer
in one line, tool descriptions are a sentence or two, errors say what to do instead.

## Web UI

The logo and favicon are `assets/logo.svg`.

Board (drag between statuses), list (sort and search), waiting-on-you list, ticket page (edit,
comments, relations, history), projects and tokens. Agents' changes appear without a reload;
refreshing every few seconds is enough. Rendered Markdown is sanitised, because agents write it.

## Tech and running

TypeScript, pnpm workspace. NestJS serves the API, the MCP endpoint and the built SvelteKit app.
SQLite with Drizzle. One Docker container that restarts with the machine, listening on `localhost`
only, and refusing requests from other origins. Tokens and passwords are stored hashed. A daily
backup is made with SQLite's `VACUUM INTO` (never a plain file copy), saved outside the Docker
volume and kept for 14 days; one is also made before each migration. The copy in daily use is separate from the one agents develop, with its own database.

## Done when

- An orchestrator can do everything with projects and tickets through MCP alone, delete and restore
  included.
- A worker token can't change a status or delete.
- The user can do the same work in the web page.
- The default user exists after the first start.
- Data survives a restart, and a backup has been restored once.
