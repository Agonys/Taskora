# Running Taskora

The copy in daily use runs in one Docker container. It serves the web page, the API and MCP on
`localhost` only, keeps its database in the Docker volume `taskora_data` and saves backups to a
folder on the computer.

Keep it apart from development: install it from its own clone, which agents don't work in. It has
its own database; `pnpm dev` uses another one, set in `backend/.env`. Commands below run in the
clone of the daily copy.

## Install

Needs Docker with Compose, started when the computer starts:

```sh
sudo systemctl enable --now docker
```

Then:

```sh
git clone <repository> taskora && cd taskora
docker compose up -d --build
```

Open <http://localhost:2137> and choose a password: whoever opens the page first sets it. The login
name is `admin`. The container restarts with the computer, unless you stopped it yourself.

No settings are needed. To change some, copy `.env.example` to `.env`, edit it and run
`docker compose up -d`: `TASKORA_PORT` changes the port, and `DEFAULT_USER_NAME` the login name,
which only counts before the password is created.

Agents connect to `http://127.0.0.1:2137/mcp` and sign in through the web page; see
[Connect an agent](../README.md#connect-an-agent-mcp). When a client signs in, the container loads
that client's details from its website, so it needs the internet then.

## Forgotten password

With the container running, on the computer that hosts it:

```sh
docker compose exec taskora node dist/auth/resetPassword.cli.js
```

It asks for the new password twice, without showing it, and logs out all browsers. Projects, tickets,
agent tokens and connected agents stay. Anyone who can run commands in the container can do this, so there is no such
link in the web page.

In development, stop the dev server and run `pnpm --filter @taskora/backend reset-password`.

## Update

```sh
git pull
docker compose up -d --build
```

On start, pending migrations are applied to a copy of the database, after a backup. The copy takes
the database's place only if they all succeed. Otherwise the database stays as it was and the
container keeps restarting: see `docker compose logs`, then go back to the previous commit
(`git checkout <commit>`) and run `docker compose up -d --build` again.

Going back after a migration that succeeded also needs the backup made before it:
`git checkout <commit>`, `docker compose build`, then [restore](#restore)
`taskora-<date>-before-migration-<number>.db`.

## Back up

Backups are made with SQLite's `VACUUM INTO`, into `backups/` (or `TASKORA_BACKUP_DIR`):

| File | Made |
| --- | --- |
| `taskora-<date>.db` | once a day while the container runs |
| `taskora-<date>-before-migration-<number>.db` | before a migration |
| `taskora-<date>T<time>-before-restore.db` | before a restore |

Attached files are in the database, so every backup holds a copy of all of them.

Dates are UTC. Files older than 14 days are deleted. A failed daily backup is only reported in
`docker compose logs`, and tried again every hour. The backups are on the same computer: copy them
elsewhere to survive a broken disk.

A backup folder of your own must exist and be writable by user 1000, the container's user.
`git clean -x` in the clone would delete `backups/`.

For one more backup right now:

```sh
docker compose exec taskora node -e "new (require('better-sqlite3'))('/data/taskora.db').exec(\"VACUUM INTO '/backups/taskora-$(date +%F)-manual.db'\")"
```

## Restore

This replaces everything in the database with the backup. What it replaces is saved first.

```sh
docker compose stop
docker compose run --rm taskora node dist/database/restore.cli.js                # lists backups
docker compose run --rm taskora node dist/database/restore.cli.js <file name>
docker compose up -d
```

An older backup is migrated on that start.

To move in a database from elsewhere, for example a development one, write it into the backup folder
with `sqlite3 <database> "VACUUM INTO 'backups/taskora-import.db'"` and restore that file.

## Import from another tracker

Two extra MCP tools port tickets with their old numbers and dates. They exist only while the switch
is on, and only for an orchestrator token.

1. Set `ALLOW_IMPORT=true` in `.env`, then run `docker compose up -d`.
2. Reconnect the orchestrator, so that it sees the new tools.
3. Create the projects to import into in the web page, then import. For one more backup first, see
   [Back up](#back-up).
4. Set `ALLOW_IMPORT=false` again and run `docker compose up -d`.

| Tool | Input |
| --- | --- |
| `import_ticket` | what `create_ticket` takes, plus `createdAt`; optional `number`, `updatedAt`, `startedAt`, `completedAt` |
| `import_comment` | `key`, `body`, `createdAt`; optional `author` |

- `number` 12 in project `FAL` gives `FAL-12`. A taken number is refused, also that of a trashed
  ticket. Later tickets count on after the highest number, which can't be undone.
- Times are ISO 8601 with a zone, such as `2025-03-01T14:30:00Z`, and not in the future.
- Send each ticket's comments oldest first: they are shown in the order they are added.
- Import relations with `link_tickets`; its history entries are dated today, and both tickets get
  `updatedAt` of now. Changing an imported ticket with another tool does the same, so give it its
  final fields on import. An imported comment or attachment moves `updatedAt` only up to its own
  date.
- Attachments are uploaded over HTTP with the command that `attachment_commands` gives the
  orchestrator, or with an orchestrator token created by hand (see
  [Attached files](../backend/README.md#attached-files)), with `createdAt` and optionally `author`
  as query parameters. Add `optimize=false` to keep images exactly as they were.
- Attachments keep to the project's [upload limits](spec.md#upload-limits), except the number of
  uploads per 10 minutes. Raise the others on the Projects page first if the old tracker has larger or
  more files.
- A refused call changes nothing, so a script can be run again. A repeated `import_comment` or
  upload that had succeeded adds it twice.

## Data

Restarting or recreating the container keeps the data: it is in the volume.
**`docker compose down -v` deletes the volume**, and with it the database.

## A second copy

To try a change in Docker without touching the daily copy, give it its own project name (which
names the container, image and volume), port and backup folder, and repeat them on every command:

```sh
mkdir -p /tmp/taskora-try
TASKORA_PORT=2222 TASKORA_BACKUP_DIR=/tmp/taskora-try \
  docker compose -p taskora-try up -d --build
```
