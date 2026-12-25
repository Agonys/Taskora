# Board

Taskora's own tickets, until Taskora can hold them. Only the orchestrator (in the main checkout) and
the user edit this file.

## Backlog

- TA-6 Attachments (version 1.1)

## Todo

- TA-3 MCP server (after TA-2)
- TA-4 REST API and generated api-client (after TA-2; login, refuse requests from other origins, serve the built web app)
- TA-8 SvelteKit app with ticket list and ticket page, login, projects, tokens (after TA-4 and TA-9)
- TA-5 Board view, waiting-on-you list (after TA-8)
- TA-7 Docker setup and backups (after TA-3 and TA-8; migrate on container start, backup first)

## In Progress

To reach a demo, tickets stack on unmerged branches; nothing merges until the user confirms.

- TA-2 Data model, role rules and services, default user, tokens — `feat/TA-2-data-model` (on TA-1), [thread](t3-thread://v2/9f153a79-495e-4097-8828-c94e65ca43a1/thread:delegated-task:command%3Amcp%3Adfd70e48-97e8-4c6f-adec-5630811e5bf7%3Adelegate-task%3A562aff71-9367-487a-bf41-9ed12df38c40)
- TA-9 Frontend foundation: SvelteKit, shadcn-svelte, theme, app layout — `feat/TA-9-frontend-foundation` (on TA-1), [thread](t3-thread://v2/9f153a79-495e-4097-8828-c94e65ca43a1/thread:delegated-task:command%3Amcp%3Adfd70e48-97e8-4c6f-adec-5630811e5bf7%3Adelegate-task%3A3d627ef1-962a-426f-b135-a11a3e870ecb)

## To Review

- TA-1 Backend scaffold: NestJS, Drizzle with SQLite, lint, tests, boundaries, CI — `feat/TA-1-backend-scaffold`, [thread](t3-thread://v2/9f153a79-495e-4097-8828-c94e65ca43a1/thread:delegated-task:command%3Amcp%3Adfd70e48-97e8-4c6f-adec-5630811e5bf7%3Adelegate-task%3Aa678752b-c075-4489-8265-0e28bfde7d06) `6ff3057`; user chose to keep ESLint (Biome trial stays unmerged on `feat/TA-1-biome-trial`)

## Done

## Canceled
