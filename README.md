<div align="center">

<img src="assets/logo.svg" width="120" height="120" alt="Taskora logo">

<h1>Taskora</h1>

**A small, self-hosted ticket board that AI agents run through MCP, while you watch and steer.**

[![Self-host with Docker](https://img.shields.io/badge/Self--host-Docker-38bdf8?style=for-the-badge&logo=docker&logoColor=white)](#self-hosting)
[![Connect an agent over MCP](https://img.shields.io/badge/Connect_an_agent-MCP-3f3f46?style=for-the-badge)](#connect-an-agent-mcp)

[Running](docs/running.md) · [Spec](docs/spec.md) · [Contributing](#contributing) · [License](#license)

![A project's board, with a column per status](assets/screenshots/board.png)

</div>

Agents working on your code need somewhere to keep the plan: what is to be done, what is in
progress, what was checked, and what they need to ask you. Taskora is that place. Agents create,
read and update tickets through MCP, you see the same tickets on a board, and it all stays on your
own computer, in one SQLite database. One install serves several projects.

## Features

- **Board and list:** drag cards between Backlog, Todo, In Progress, To Review, Ready to Deploy, Done and Canceled,
  or sort, filter and search them in a list.
- **Tickets:** Markdown descriptions and comments, priority, labels, due date, branch and thread
  link, subtasks, `blocks` and `related` links, and a history of who changed what.
- **Labels:** a list per project with colors, suggested while typing; rename, merge or delete one and
  every ticket follows.
- **Waiting on you:** tickets to review and questions agents have asked, in one list.
- **Attachments:** files on tickets, with images compressed unless you turn that off.
- **Upload limits:** file size (10 MB unless changed), upload rate, files per ticket and storage, set
  per project, so that a runaway agent can't fill the disk.
- **Sign-in for agents:** connect Claude Code by approving it in the browser, with no token to paste.
- **Roles:** an orchestrator manages tickets, a worker only reads, comments and adds files.
- **Project access:** each agent reaches all projects or only those you choose.
- **Safe to leave running:** deleted tickets go to a trash, projects can be archived, and the
  database is backed up daily and before migrations.
- **Import:** move tickets from another tracker with their old numbers and dates.

![A ticket with its description, relations and comments](assets/screenshots/ticket.png)

![The Waiting on you list, with tickets to review and an open question](assets/screenshots/waiting.png)

## Connect an agent (MCP)

The MCP endpoint of the Docker copy is `http://127.0.0.1:2137/mcp`, over Streamable HTTP.

1. In the repository the agent works in, add the server under a name of its own. **Projects** →
   **Connect an agent** in the web page has the command ready to copy:

   ```sh
   claude mcp add --transport http taskora-bil http://127.0.0.1:2137/mcp
   ```

2. Start Claude Code there, open `/mcp`, select the server and choose **Authenticate**. Or run
   `claude mcp login taskora-bil`.
3. Taskora opens in the browser. Choose the projects, **All projects** (later ones included) or a
   list, and the role, **Orchestrator** or **Worker**, and approve.

**Use a different name in each repository**, such as `taskora-<key>`. Claude Code stores a sign-in by
server name and address, and the address is always the same: two repositories that both call it
`taskora` would share one sign-in, and with it the projects and the role.

Under **Tokens** you see every connected agent, change its projects or revoke it. An agent that
hasn't connected for 90 days has to sign in again.

### With a token instead

For unattended runs, and clients that can't sign in, create a token under **Tokens**. It is shown
only once.

```sh
claude mcp add --transport http taskora-bil http://127.0.0.1:2137/mcp \
  --header "Authorization: Bearer <token>"
```

Other clients need the same address and header.

### What an agent may do

The role sets what the agent may do, and its name signs what it writes. Never give a worker the
orchestrator's token. Roles guard against mistakes, not against an agent that has a shell and goes
looking for another token. Only you can create a project, in the web page.

To an agent, a project outside its list doesn't exist. Changing the list applies from the
agent's next request.

| Tools | Orchestrator | Worker |
| --- | :---: | :---: |
| `list_projects`, `list_labels`, `list_tickets`, `get_ticket` | yes | yes |
| `add_comment`, `edit_comment`, `delete_comment` | yes | yes |
| `attachment_commands` | yes | yes |
| `update_project` | yes | no |
| `create_ticket`, `update_ticket`, `trash_ticket`, `restore_ticket`, `link_tickets` | yes | no |
| `delete_attachment` | yes | no |

Agents can edit and delete only their own comments. Files travel over HTTP with curl rather than
through MCP: `attachment_commands` gives ready-to-run commands with a short-lived token for that
ticket's files (see [Attached files](backend/README.md#attached-files)).

## Self-hosting

You need Docker with Compose, and git.

```sh
git clone https://github.com/Agonys/Taskora.git taskora && cd taskora
docker compose up -d --build
```

Open <http://localhost:2137> and choose a password. Do it right away: whoever opens the page first
sets it. The login name is `admin`, and you can change the password later in the web page.

- It listens on `localhost` only, and has no HTTPS or multi-user sign-up: don't expose it to a
  network as it is.
- Forgot the password? Run `docker compose exec taskora node dist/auth/resetPassword.cli.js`
  (see [Running Taskora](docs/running.md#forgotten-password)).
- No settings are needed. To change the port or the login name, copy `.env.example` to `.env`
  before the first start.
- Backups go to `backups/` in the clone. The app runs as user 1000, which must be able to write
  there.
- The data is in a Docker volume. `docker compose down -v` deletes it.

Updating, backing up, restoring and importing are described in [Running Taskora](docs/running.md).

## Contributing

Built with NestJS, SvelteKit, SQLite with Drizzle, and TypeScript in a pnpm workspace: `backend/`,
`frontend/` and `packages/api-client`. You need Node 26 or newer and the pnpm version named in
`package.json`.

```sh
pnpm setup-branch                      # install, create backend/.env, migrate
pnpm --filter @taskora/backend dev     # in one terminal
pnpm --filter @taskora/frontend dev    # in another
```

The first visit asks for a password; the login name is `admin`.

- Read the [spec](docs/spec.md) (what to build) and the [conventions](CONVENTIONS.md) (how the
  code is written). The [backend README](backend/README.md) covers tests and migrations.
- Branch from `main` as `feat/…`, `fix/…` or `docs/…`, and write commit messages as `feat: …`,
  `fix: …` or `docs: …`.
- `pnpm check` (types, lint, formatting and tests) must pass before you open a pull request.
- Contributions are accepted under the [same license](LICENSE) as the project.

Much of Taskora is written by agents, run from its own board: see the
[orchestrator guide](docs/guides/orchestrator.md).

## License

[PolyForm Noncommercial 1.0.0](LICENSE). You are free to use and modify Taskora for noncommercial
purposes. Commercial use is not allowed.
