# Taskora

A self-hosted ticket board for agents: NestJS (API and MCP), SvelteKit, SQLite with Drizzle, Docker.
pnpm workspace: `backend/`, `frontend/`, `packages/api-client`.

Read [docs/spec.md](docs/spec.md) for what to build and [CONVENTIONS.md](CONVENTIONS.md) before
changing code.

## Rules

- Do only what's asked. Ask when the choice is the user's.
- The user edits files too: check `git status` first and never revert their changes.
- The backend owns all data types. Frontend work doesn't change `backend/`: raise what you need
  and discuss it first.
- Readable code matters: the user maintains it by hand.
- Don't take over the user's running containers, ports or database. Run your own copy.
- `pnpm check` passes before work is handed over.
- Browser testing is headless, with your own browser and a temporary profile. Never open a window
  or drive the user's browser (such as through the `brave-devtools` tools): they are working on
  the same desktop.
- Work that changes how a page looks or behaves comes with screenshots for the user to review:
  at least 1920x1080, of each changed screen and state, from your own copy with made-up data.

## Git

- Branch from `main` (`feat/…`, `fix/…`, `docs/…`). Merge only after the user confirms it works,
  with `pnpm merge-branch`, which squash-merges if the checks pass. Push `main` after merging.
- Commit messages: `feat: …`, `fix: …`, `docs: …`. No `Co-Authored-By` line, ever.
- A worker in a worktree runs `git switch --detach` after its last commit, and
  `git switch <branch>` again before any correction. Workers never push or
  merge.
- Ask before force-pushing, rewriting pushed history, releasing or changing repo visibility.

## Replies

Lead with the result. Never cut failures, skipped steps, assumptions or choices left to the user.
A delegated worker reports the check run, its result and the commit, plus only problems and what it
couldn't check, and embeds the screenshots as Markdown images with absolute paths, saved outside
the repo.
