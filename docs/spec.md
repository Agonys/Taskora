# Taskora spec

A small self-hosted ticket board that AI agents run through MCP, with a web page for the user to
watch and steer. It serves several projects from one install.

**Version 1:** projects, tickets, statuses, dates, comments, relations, activity history, a
"waiting on you" list, MCP server, board view and list view.

**Version 1.1:** attachments.

**Not planned:** calendar (until missed), sprints, estimates, time tracking, notifications, custom
fields, public sign-up, expiring claims.

## Records

| Record        | Fields                                                                                                                                                                                   |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| User          | name, password hash; one default user in version 1                                                                                                                                       |
| Token         | user, name, role (orchestrator, worker), project access (all, or a list), token hash; for an agent that [signed in](#signing-in), an expiry date instead of the hash                     |
| OAuth token   | token it belongs to, client, hashes of an access and a refresh token, expiry                                                                                                             |
| OAuth client  | name, redirect addresses; only clients that registered themselves                                                                                                                        |
| Project       | user, name, key prefix (`BIL`), archived, color (optional), icon (optional)                                                                                                              |
| Ticket        | key (`BIL-12`), title, description (Markdown), status, priority, labels, due date (optional), release (optional), branch, thread link, version, created_at, updated_at, started_at, completed_at, deleted_at |
| Comment       | ticket, author, body (Markdown), needs user, resolves, created_at                                                                                                                        |
| Relation      | from ticket, to ticket, type                                                                                                                                                             |
| Attachment    | ticket, author, file name, content type, size, file, created_at                                                                                                                          |
| Label         | project, name, color; a ticket has any number of its project's labels                                                                                                                    |
| Upload limits | project, largest file, uploads per 10 minutes, files per ticket, total storage; only for a project whose limits were changed                                                             |
| Activity      | ticket, user or token, field, old value, new value, created_at                                                                                                                           |

Ticket keys count up per project and are never reused. Relation types: `parent` (one per ticket),
`blocks`, `related`. Cycles in `parent` and `blocks` are rejected.

The server sets the timestamps: `started_at` on the first move to `In Progress`, `completed_at` on
a move to `Done`, cleared if the ticket is reopened. `updated_at` moves on every change to a ticket,
comments, links (on both tickets) and attachments added or deleted included.

The one exception is [importing](running.md#import-from-another-tracker) from another tracker: while
the server runs with `ALLOW_IMPORT=true`, an orchestrator can give a new ticket its old number and
timestamps, and a comment or attachment its old date and author name. Such an old comment or file
moves `updated_at` forward to its own date, never back. Links take no date, so they count as made
now.

Changing a title or description needs the ticket's current `version`; a stale one is refused, so
one writer can't silently erase another's text. Other fields need no version.

Agents can also add and remove single labels and append to the description. These change what the
ticket holds at that moment, so they keep other writers' work and need no version. An append still
counts up the version, so a later replacement based on the older text is refused.

Every author can edit and delete their own comments, and the user can edit and delete all of
them. An agent's own comments are those written with its token under its name, so a new token
doesn't own what an old one wrote, and a comment imported under another name is only the user's to
change. Editing changes the text only. A deleted comment stays stored but is shown to nobody and
found by no search, and it neither asks nor answers a question. The ticket page then gives both
counts, such as "3 comments (5 in total)". The history says that a comment was edited or deleted,
never what it said.

A project's key prefix is unique and never changes.

A project's color and icon mark it beside its name in the web page. The color is
one of a built-in set or any other that can be seen on the dark page (contrast 3:1). The icon is a
built-in one, a Lucide one by name, or an uploaded SVG, PNG or WebP of at most 256 KB, which the
server draws again as a 128px PNG and stores in the database; nothing of the uploaded file is kept.
An image keeps its own colors unless all of it is too dark, when its shape takes the project's
color. Both are set in the web page, the color also through MCP, and neither while the project is
archived.

An archived project is locked: nothing about its tickets can be changed, by anyone, imports
included. That covers new tickets, edits and status changes, trash and restore, comments, links
(also one from another project's ticket) and attachments. The project can't be renamed either.
Reading and unarchiving still work.

## Labels

Each project has its own list of [labels](#records), each a name and a color, nothing else. A label
is put on a ticket by its name. A name the project doesn't have yet, from the web page or an agent,
adds it to the list, with the next of seven built-in colors in turn. Unused labels stay listed.

Names are compared ignoring the case of any letter: `BUG` on a ticket means the project's `bug`, and
keeps its spelling. Labels that differed only in case before there were lists are kept apart, until
the user merges them.

The web page suggests the project's labels while one is typed. Agents are told, in the tool
descriptions, to call `list_labels` and reuse a matching one instead of adding a similar name.

The Labels page lists the selected project's labels with how many tickets use each, trashed tickets
not counted. There the user, and no agent, defines a label, renames it, changes its color (a
built-in one or any other that can be seen on the dark page, as for a project), merges it into
another label of the project, or deletes it. A change applies to every ticket with the label,
trashed ones included; deleting takes it off them, and merging gives them the other label instead. A
new name can't be one that another label has: merge the two instead. None of these changes a
ticket's `updated_at` or history, which keep the names as they were written. An archived project's
labels can't be changed.

For the web page only:

| Request                       | Does                                                                 |
| ----------------------------- | -------------------------------------------------------------------- |
| `GET /api/labels`             | the labels and their ticket counts; `?project=BIL` for one project's |
| `POST /api/labels`            | defines one                                                          |
| `PATCH /api/labels/{id}`      | renames or recolors one                                              |
| `POST /api/labels/{id}/merge` | merges it into the label given as `into`                             |
| `DELETE /api/labels/{id}`     | deletes one                                                          |

## Statuses and roles

`Backlog` → `Todo` → `In Progress` → `To Review` → `Ready to Deploy` → `Done`, or `Canceled`.

`Ready to Deploy` means the work is approved and waiting to be released. It isn't finished: the
ticket still blocks others and doesn't count as a done subtask, and `completed_at` stays empty until
`Done`. It isn't [waiting on you](#waiting-on-you) either, unless it has an open question.

A ticket's `release` says which release it ships in, so the status shows what is waiting and the
field for which release. It is free text, such as `0.95.0`, empty by default, one per ticket, with no
list of releases to manage. It is set on the ticket page or through MCP, and changes show in the
history. `list_tickets` filters by the whole value, ignoring case. The board and list don't show or
filter it.

- The **orchestrator** acts as the user: same rights over projects and tickets, including every
  status and delete, but not over the user's [comments](#records), or another agent's. History shows
  which of the two made a change. The one thing it can't do with projects is create one: only the
  user does, in the web page.
- **Workers** can only use `list_projects`, `list_labels`, `list_tickets`, `get_ticket`, `add_comment`,
  `edit_comment`, `delete_comment` and `attachment_commands`, and add and read attachments.
- Each role has its own token or sign-in, and a worker must never be handed the orchestrator's. Roles stop
  mistakes; they don't stop an agent that has a shell and goes looking for another token.
- Deleting moves a ticket to a trash it can be restored from.
- A token reaches only the projects of its [project access](#project-access).
- Passwords, tokens and connections are managed only in the web page.

There is one user. A new install has none: the web page asks for a password on the first visit, and
whoever opens it first sets it. That works only until the user exists, and before that no agent can
have a token. Every project and token belongs to a user, so adding users later needs no rework of
the data.

A forgotten password is reset by a command on the hosting machine, which asks for the new one and
ends all web sessions; projects, tickets and tokens stay. The web page offers no such reset.

## Project access

Each token has either **All projects**, those created later included, or a list of projects. The
user chooses when creating the token or letting an agent connect, where nothing is chosen beforehand, and can change it later
in the web page. A change applies from the next request on, without a new token or connection.
Tokens made before this existed have all projects.

To a token, a project outside its access doesn't exist, in every MCP tool and over HTTP, also with
a temporary token from `attachment_commands`: it is refused in the same words as a project or
ticket that was never there. Links between a ticket inside the access and one outside are left out
of relations, parent, `blockedBy` and history. Two refusals still follow from such links: a ticket
whose parent is hidden can't be given another, and a link that would close a cycle through hidden
tickets is refused. Neither names them. Text that people or agents wrote, such as a key mentioned
in a description, is shown as written.

## Signing in

An agent connects without a token to paste, by the
[MCP authorization specification](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)
(OAuth 2.1). Taskora is its own authorization server. The client finds the addresses from the MCP
endpoint's refusal and opens `/connect` in the browser. The user logs in, or sets the password on a
new install, sees which client asks and where the answer goes, chooses projects, role and name, and
approves. Nothing is chosen beforehand, and Approve stays disabled until projects and a role are.

What comes out is a **connection**: a token like the others, in the same list, with the same
[project access](#project-access) and roles, whose access can be changed and which can be revoked
without the agent connecting again. It has no secret of its own. The agent gets an access token for
one hour and a refresh token that is replaced on every use. A connection unused for 90 days
expires. Tokens created by hand stay, for unattended runs and clients that can't sign in.

- Only the web page's session can approve, never a bearer token, and every sign-in asks again. The
  page can't be shown inside another one.
- A client is known by its metadata document (its id is an https address) or, failing that,
  registers itself. A document is fetched only for a logged-in user, only from public addresses,
  without following redirects, at most 16 KB.
- The answer goes only to an address the client gave beforehand, over https or on this computer,
  where any port is accepted. PKCE with S256 is required.
- A code works once, for 5 minutes. If a code or a replaced refresh token is used again, someone
  copied it, and the connection ends. For one minute a replaced refresh token still works, because
  two sessions of an agent may refresh at once.
- An access token works for MCP only, not on the attachment routes. `attachment_commands` works as
  with other tokens.

Claude Code keeps one sign-in per server name and address, so each repository needs its own name,
`taskora-<key>`, or they would share one agent's rights. The web page gives the command per project.

## Attachments

Files on a ticket, stored in the database, so that backups and restores include them. Every role
adds and reads them, within the project's [upload limits](#upload-limits); the user and the
orchestrator delete them, for good. Adding and deleting show in the history. A trashed ticket's
files can be read, not changed.

JPEG, PNG and WebP images are compressed unless the upload says otherwise, keeping format and
name: JPEG and WebP at quality 80, PNG at quality 100. The original is kept if the result isn't
smaller or compressing fails; GIFs, animations and other files are never touched. A compressed image
loses its metadata, such as EXIF (its orientation is applied first), and a PNG is reduced to at most
256 colours, which can still shift colours in an image with very many of them.

Files travel over HTTP, never through MCP, with the web page's session, an agent's bearer token or a
temporary one:

| Request                                      | Does                                                                              |
| -------------------------------------------- | --------------------------------------------------------------------------------- |
| `GET /api/tickets/{key}/attachments`         | lists them                                                                        |
| `POST /api/tickets/{key}/attachments`        | adds one, sent as the multipart field `file`; `?optimize=false` stores it exactly |
| `GET /api/tickets/{key}/attachments/{id}`    | downloads one                                                                     |
| `DELETE /api/tickets/{key}/attachments/{id}` | deletes one                                                                       |

`attachment_commands` puts a temporary token into its commands, so that agents need not hold their
own token in a variable. It only uploads and downloads the files of that one ticket: it lists and
deletes nothing, and works on no other route and not for MCP. It may do what the asking agent may
at the moment of use, and signs uploads as that agent. It expires after 10 minutes, and ends early
if the agent's token is revoked or the server restarts. It does show up in the agent's transcript,
which its short life and narrow reach make acceptable.

Uploads are untrusted: every download is sent with `nosniff`, and only PNG, JPEG, GIF and WebP,
told by their content, are shown in the browser. Everything else, HTML and SVG included, is saved
as a file.

### Upload limits

A safety net against accidents, such as an upload loop. Each project has these, with a default:

| Limit                  | Default               | Counted                                                       | Refused with |
| ---------------------- | --------------------- | ------------------------------------------------------------- | ------------ |
| Largest file size      | 10 MB, at most 100 MB | on the uploaded file, before compressing                      | 413          |
| Uploads per 10 minutes | 50                    | uploads to the project, also of files deleted since           | 429          |
| Files per ticket       | 50                    | files now on the ticket                                       | 409          |
| Total storage          | 1 GB                  | files now in the project as stored, trashed tickets' included | 413          |

MB and GB are 1024-based. The limits apply to everyone, the user included, and to every way of
uploading. Only the user changes them, on the Projects page, and not while the project is archived;
no agent can, through MCP or the API. A refusal says which limit and its value. Lowering a limit
deletes nothing: only new uploads are refused.

An imported file (with `createdAt`) is not held up by the uploads per 10 minutes, and doesn't count
towards them unless its date falls in them. The other limits apply, so raise them before an import
that needs it.

100 MB is the highest largest file size because a file is held in memory while it is uploaded and
downloaded, and every backup copies it. Taskora needs no other setting for it; a proxy put in front
of it has to allow bodies that large too.

The web page warns from 80% of a limit, and says when it is reached. A project's total storage is a
banner at the top of its board, list and waiting views. A ticket's attachments show their count
against the files per ticket, such as (39/50), with a notice from 80%.

For the web page only:

| Request                                 | Does                                                                                |
| --------------------------------------- | ----------------------------------------------------------------------------------- |
| `GET /api/projects/{key}/upload-limits` | the limits, their defaults, the storage used and the uploads in the last 10 minutes |
| `PUT /api/projects/{key}/upload-limits` | sets all four limits, sizes in bytes                                                |

## Waiting on you

One list of what needs the user: tickets in `To Review`, and tickets with an open question. The web
page shows and counts only those of the selected project. The list is worked out from the comments,
not stored on the ticket. A comment with `needs user` opens a question; a later comment from the
user, or one from the orchestrator with `resolves`, closes it. Tickets of archived projects are left
out.

A finished task gets a comment naming the check that ran, its result and the commit. This is a
habit, not enforced by the server.

## MCP

HTTP transport; each agent's token, created by hand or by [signing in](#signing-in), sets its role and is the author of what it writes.

| Tool                  | Input                                                                                                                                | Returns                                                                                                                                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `list_projects`       | none                                                                                                                                 | keys, names and any color set                                                                                                                  |
| `update_project`      | key; new name, color, archived flag                                                                                                  | key                                                                                                                                            |
| `list_labels`         | project                                                                                                                              | names with how many tickets use each                                                                                                           |
| `list_tickets`        | project; optional statuses, label, release, text, waiting, trash, changed since, sort, order, limit, offset                                   | tickets with key, title, status, priority, labels, release, parent, unfinished blockers and last change, empty ones left out; next offset if more match |
| `get_ticket`          | key; optional comments and history                                                                                                   | ticket with relations and attachments' id, name and size; with comments, their number in total if some were deleted                            |
| `create_ticket`       | project, title; optional fields                                                                                                      | key                                                                                                                                            |
| `update_ticket`       | key and only the changed fields; labels to add or remove, text to append to the description; version to replace title or description | key, status, version                                                                                                                           |
| `trash_ticket`        | key                                                                                                                                  | confirmation                                                                                                                                   |
| `restore_ticket`      | key                                                                                                                                  | confirmation                                                                                                                                   |
| `add_comment`         | key, body, needs user or resolves flag                                                                                               | comment id                                                                                                                                     |
| `edit_comment`        | key, comment id, body                                                                                                                | comment id                                                                                                                                     |
| `delete_comment`      | key, comment id                                                                                                                      | confirmation                                                                                                                                   |
| `link_tickets`        | from, to, type, remove flag                                                                                                          | confirmation                                                                                                                                   |
| `attachment_commands` | key                                                                                                                                  | the curl commands to upload and download the ticket's files, with a temporary token                                                            |
| `delete_attachment`   | key, attachment id                                                                                                                   | confirmation                                                                                                                                   |

With `ALLOW_IMPORT=true`, off by default, an orchestrator token is also offered:

| Tool             | Input                                                                              | Returns    |
| ---------------- | ---------------------------------------------------------------------------------- | ---------- |
| `import_ticket`  | as `create_ticket`, created at; optional number, updated, started and completed at | key        |
| `import_comment` | key, body, created at; optional author name                                        | comment id |

An old attachment is uploaded over HTTP with `?createdAt=` and optionally `&author=`, which only
work while `ALLOW_IMPORT=true`, for the orchestrator.

Keep answers small: lists carry no descriptions or comments and default to 20 rows, writes answer
in one line, tool descriptions are a sentence or two, errors say what to do instead.

Searching by text, in `list_tickets` and in the web page, looks in a ticket's key, title,
description and comments. It ignores the case of any letter, but not diacritics: `łódź` finds
`Łódź`, `lodz` doesn't.

## Web UI

The logo and favicon are `assets/logo.svg`.

Board (drag between statuses, search and filter), list (sort, search and filter), waiting-on-you
list, ticket page (edit, comments, relations, attachments, history), [labels](#labels), projects and
tokens, connections included. Agents' changes appear without a reload; refreshing every few seconds
is enough. Files are added with a picker, by dropping or by pasting, with a "Compress images" box
that starts ticked; images are previewed and deleting asks first. A parent's page adds subtasks and
shows how many are done, leaving out canceled and trashed ones, and a subtask's board card names its
parent. Rendered Markdown is sanitised, because agents write it, and shows no images but attached
ones.

The board and the list filter by status and by label, with any number of each ticked: a ticket is
shown if it has one of the ticked statuses and one of the ticked labels, and matches the search.
Nothing ticked filters nothing. On the board, ticked statuses also leave only their columns.

In descriptions and comments, a link to a ticket on this server, or its key standing alone between
spaces, shows as a badge with status, key and title that opens the ticket. Keys in code and keys of
no ticket stay text, and the stored Markdown is not changed.

Comments are written and edited in a rich text editor and stored as Markdown; deleting asks first.
Saving without a change leaves the stored text exactly as it was. Saving a change writes the whole
comment in the editor's style, which can lose what it can't hold: the link around a remote image,
reference definitions that nothing uses (hidden `[//]: #` notes among them) and repeated ones. A file
added, pasted or dropped in the editor is attached to the ticket and put into the comment as an image
or a link.

## Tech and running

TypeScript, pnpm workspace. NestJS serves the API, the MCP endpoint and the built SvelteKit app.
SQLite with Drizzle. One Docker container that restarts with the machine, listening on `localhost`
only, and refusing requests from other origins. Tokens and passwords are stored hashed. A daily
backup is made with SQLite's `VACUUM INTO` (never a plain file copy), saved outside the Docker
volume and kept for 14 days; one is also made before each migration. The copy in daily use is separate from the one agents develop, with its own database.

## Done when

- An orchestrator can do everything with projects and tickets through MCP alone, delete and restore
  included, except create a project.
- A worker token can't change a status or delete.
- The user can do the same work in the web page.
- A new install starts without settings, and the first visit creates the default user.
- Data survives a restart, and a backup has been restored once.
