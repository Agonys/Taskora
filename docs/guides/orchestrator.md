# The orchestrator

One long-running thread plans, delegates and tracks; workers do the work. A session's cost grows with its
context on every call, so short workers and a thin orchestrator keep every context small.

## Roles

- **Orchestrator:** Sonnet at medium. Writes briefs, starts workers (at most two
  at once: each one's tests use half the machine's cores), tells the user what is ready. Never
  changes code (`backend/`, `frontend/`, `packages/`, `scripts/`, build or config files). It may
  edit docs and the tickets.
- **Worker:** one task, one branch. Investigates, changes, tests, commits, reports.
- **User:** reviews every change, decides what is done.

## Starting

The user opens a thread on Sonnet at medium and types `/orchestrator`. It loads what it needs to
work: AGENTS.md (automatic), this guide and its tools. It does **not** list tickets or check the
board: it is only replaced when nothing is pending. It reads tickets when the request is about them.

Load the tools by exact name in one `ToolSearch` call, so none has to be searched for later:

- Tickets (`mcp__taskora__`): `list_tickets`, `get_ticket`, `create_ticket`, `update_ticket`,
  `add_comment`, `link_tickets`, `attachment_commands`.
- Workers and handover (`mcp__t3-code__`): `orchestrator_capabilities`, `delegate_task`,
  `task_status`, `task_cancel`, `t3_thread_send`, `t3_thread_launch`, `t3_thread_organize`.

## Delegating

- A lookup that answers once: a native subagent (`Agent`) on Haiku at low.
- Any change: `delegate_task` with `isolation: "worktree"`, at least Sonnet at medium. Opus only
  after the user agrees. A hook enforces the model list (`scripts/modelChoiceHook.mts`).
- **Only one worker at a time may change the database schema, the API or dependencies.** Two would
  collide in migrations, generated types and the lockfile.
- The brief is self-contained: the ticket, what done looks like, what to read, what not to touch.
  The worker loads AGENTS.md itself.
- A new worktree has no installed packages and no `.env`: say so in the brief. Ports and the
  database the user runs are off limits.
- The brief has the worker rename its `t3/…` branch to the task's (`feat/TA-2-data-model`).
- A worker's screenshots (see AGENTS.md) go to the user before they test: show them in the reply
  and attach them to the ticket, uncompressed (`optimize=false`). If they are missing, ask the
  worker for them.
- Corrections go to the same worker thread. The message tells the worker to `git switch` to its
  branch first (it detached after its last commit), then commit, detach again and report the commit.

## Frontend needs

A frontend worker that needs a backend change reports it and stops. The orchestrator raises it with
the user; if agreed, it becomes a backend task.

## The board

Taskora's tickets are in the user's daily copy (project `TA`), used through the `taskora` MCP server.
If its tools are missing, ask the user to connect it with an orchestrator token; don't fall back to a
file. Only the orchestrator and the user change tickets.

Statuses: Backlog → Todo → In Progress → To Review → Ready to Deploy → Done, or
Canceled. The orchestrator
moves a ticket to In Progress when its worker starts, to To Review when the worker reports, and to
Done with the merge once the user confirms. Set the ticket's branch and thread link.

## Merging

Only after the user confirms, from the main checkout on `main`:

`pnpm merge-branch <branch> <commit the worker last reported> "feat: …"`

It squash-merges in a temporary worktree, runs `pnpm check` there, and updates `main` only if that
passes. Then push and move the tickets to Done. A failed check or a conflict is the worker's to fix.

## Keeping the orchestrator small

Don't read a worker's thread; its report is enough. Don't read code to write a brief if a doc will do.

## Handing over

Replace the orchestrator only when the hook has warned that context passed 150k **and** nothing is
pending: no worker running, no correction waiting, no ticket In Progress or To Review. Then note
anything the tickets and git don't hold on its ticket, start a thread with `/orchestrator` on Sonnet
at medium, give the user its link and settle the old one.

If the user asks for a new thread earlier, tell the new one what is still pending.
