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
cp .env.example .env        # then set DEFAULT_USER_PASSWORD
docker compose up -d --build
```

Open <http://localhost:2137> and log in as `admin`. The container restarts with the computer, unless
you stopped it yourself. `TASKORA_PORT` in `.env` changes the port; run `docker compose up -d`
after changing `.env`.

Agents connect to `http://127.0.0.1:2137/mcp`; see
[Connect an agent](../backend/README.md#connect-an-agent).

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

## Data

Restarting or recreating the container keeps the data: it is in the volume.
**`docker compose down -v` deletes the volume**, and with it the database.

## A second copy

To try a change in Docker without touching the daily copy, give it its own project name (which
names the container, image and volume), port and backup folder, and repeat them on every command:

```sh
mkdir -p /tmp/taskora-try
TASKORA_PORT=2222 TASKORA_BACKUP_DIR=/tmp/taskora-try DEFAULT_USER_PASSWORD=try \
  docker compose -p taskora-try up -d --build
```
