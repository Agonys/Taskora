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
| Ticket | key (`BIL-12`), title, description (Markdown), status, priority, labels, start date, due date, branch, thread link, waiting on user, created, updated, deleted |
| Comment | ticket, author, body (Markdown), needs user, created |
| Relation | from ticket, to ticket, type |
| Activity | ticket, user or token, what changed, when |

Ticket keys count up per project and are never reused. Relation types: `parent` (one per ticket),
`blocks`, `related`. Cycles in `parent` and `blocks` are rejected.

## Statuses and roles

`Backlog` → `Todo` → `In Progress` → `To Review` → `Done`, or `Canceled`.

- The **orchestrator** acts as the user: same rights over projects and tickets, including every
  status and delete. History shows which of the two made a change.
- **Workers** read tickets and comment. They can't change status or delete.
- Deleting moves a ticket to a trash it can be restored from.
- Passwords and tokens are managed only in the web page.

One user is created on first start; its first password comes from the setup configuration. Every
project and token belongs to a user, so adding users later needs no rework of the data.

## Waiting on you

One list of what needs the user: tickets in `To Review`, and tickets with an open question. A
comment with `needs user` marks the ticket; the user's next comment on it clears the mark.

A finished task gets a comment naming the check that ran, its result and the commit. This is a
habit, not enforced by the server.

## MCP

HTTP transport; each agent's token sets its role and is the author of what it writes.

| Tool | Input | Returns |
| --- | --- | --- |
| `list_projects` | none | keys and names |
| `save_project` | name, key prefix; an existing key to edit or archive | key |
| `list_tickets` | project; optional status, label, text, waiting, trash, limit | key, title, status |
| `get_ticket` | key; optional comments and history | ticket with relations |
| `create_ticket` | project, title; optional fields | key |
| `update_ticket` | key and only the changed fields | key and status |
| `delete_ticket` | key, restore flag | confirmation |
| `add_comment` | key, body, needs user flag | comment id |
| `link_tickets` | from, to, type, remove flag | confirmation |

Keep answers small: lists carry no descriptions or comments and default to 20 rows, writes answer
in one line, tool descriptions are a sentence or two, errors say what to do instead.

## Web UI

Board (drag between statuses), list (sort and search), waiting-on-you list, ticket page (edit,
comments, relations, history), projects and tokens. Agents' changes appear without a reload;
refreshing every few seconds is enough.

## Tech and running

TypeScript, pnpm workspace. NestJS serves the API, the MCP endpoint and the built SvelteKit app.
SQLite with Drizzle. One Docker container that restarts with the machine, listening on `localhost`
only. Tokens and passwords are stored hashed. A daily copy of the database is kept for 14 days. The
copy in daily use is separate from the one agents develop, with its own database.

## Done when

- An orchestrator can do everything with projects and tickets through MCP alone, delete and restore
  included.
- A worker token can't change a status or delete.
- The user can do the same work in the web page.
- The default user exists after the first start.
- Data survives a restart, and a backup has been restored once.
