# Board

Taskora's own tickets, until Taskora can hold them. Only the orchestrator (in the main checkout) and
the user edit this file.

## Backlog


## Todo


Awaiting the user (found testing MCP, not a ticket yet): search ignores case for ASCII only.

## In Progress

- TA-16 Text editor for comments: embed links and attachments, format text — `feat/TA-16-comment-editor`, [thread](t3-thread://v2/9f153a79-495e-4097-8828-c94e65ca43a1/thread:delegated-task:command%3Amcp%3Ac4fe7d91-caa4-497f-93b6-b9dcee1ddb20%3Adelegate-task%3Ata-16-comment-editor)
- TA-18 Archived projects are locked — `fix/TA-18-ticket-fixes`, [thread](t3-thread://v2/9f153a79-495e-4097-8828-c94e65ca43a1/thread:delegated-task:command%3Amcp%3Ac4fe7d91-caa4-497f-93b6-b9dcee1ddb20%3Adelegate-task%3Ata-18-19-20-backend-fixes)
- TA-19 Every change to a ticket updates its last-updated time — `fix/TA-18-ticket-fixes`, [thread](t3-thread://v2/9f153a79-495e-4097-8828-c94e65ca43a1/thread:delegated-task:command%3Amcp%3Ac4fe7d91-caa4-497f-93b6-b9dcee1ddb20%3Adelegate-task%3Ata-18-19-20-backend-fixes)
- TA-20 PNG optimization quality 100 — `fix/TA-18-ticket-fixes`, [thread](t3-thread://v2/9f153a79-495e-4097-8828-c94e65ca43a1/thread:delegated-task:command%3Amcp%3Ac4fe7d91-caa4-497f-93b6-b9dcee1ddb20%3Adelegate-task%3Ata-18-19-20-backend-fixes)
- TA-21 Attachment gallery: open attachments enlarged in a modal, move with arrows and arrow keys — `feat/TA-21-attachment-gallery`, [thread](t3-thread://v2/9f153a79-495e-4097-8828-c94e65ca43a1/thread:delegated-task:command%3Amcp%3Ac4fe7d91-caa4-497f-93b6-b9dcee1ddb20%3Adelegate-task%3Ata-21-attachment-gallery)

## To Review

## Done

TA-1 to TA-5, TA-8 and TA-9 were merged together, without squashing, as `9c45f4e`.

- TA-1 Backend scaffold: NestJS, Drizzle with SQLite, lint, tests, boundaries, CI — `feat/TA-1-backend-scaffold`, [thread](t3-thread://v2/9f153a79-495e-4097-8828-c94e65ca43a1/thread:delegated-task:command%3Amcp%3Adfd70e48-97e8-4c6f-adec-5630811e5bf7%3Adelegate-task%3Aa678752b-c075-4489-8265-0e28bfde7d06) `6ff3057`; user chose to keep ESLint (Biome trial stays unmerged on `feat/TA-1-biome-trial`)
- TA-2 Data model, role rules and services, default user, tokens — `feat/TA-2-data-model` (on TA-1), [thread](t3-thread://v2/9f153a79-495e-4097-8828-c94e65ca43a1/thread:delegated-task:command%3Amcp%3Adfd70e48-97e8-4c6f-adec-5630811e5bf7%3Adelegate-task%3A562aff71-9367-487a-bf41-9ed12df38c40) `59e4d4b`; open bug: a label change involving commas can be silently lost (`ticketChanges.ts`), user to decide
- TA-9 Frontend foundation: SvelteKit, shadcn-svelte, theme, app layout — `feat/TA-9-frontend-foundation` (on TA-1), [thread](t3-thread://v2/9f153a79-495e-4097-8828-c94e65ca43a1/thread:delegated-task:command%3Amcp%3Adfd70e48-97e8-4c6f-adec-5630811e5bf7%3Adelegate-task%3A3d627ef1-962a-426f-b135-a11a3e870ecb) `37de1f6`
- TA-3 MCP server — `feat/TA-3-mcp-server` (on TA-2), [thread](t3-thread://v2/9f153a79-495e-4097-8828-c94e65ca43a1/thread:delegated-task:command%3Amcp%3Adfd70e48-97e8-4c6f-adec-5630811e5bf7%3Adelegate-task%3Ad247fa49-f1a8-4bb1-8ad7-f1453871393f) `b046d7e`
- TA-4 REST API and generated api-client; login, refuse requests from other origins, serve the built web app — `feat/TA-4-rest-api` (on TA-2), [thread](t3-thread://v2/9f153a79-495e-4097-8828-c94e65ca43a1/thread:delegated-task:command%3Amcp%3Adfd70e48-97e8-4c6f-adec-5630811e5bf7%3Adelegate-task%3A38765044-9804-48c8-ab12-0726abf36eb4) `28f967c`
- TA-8 SvelteKit app with ticket list and ticket page, login, projects, tokens — `feat/TA-8-web-app` (on TA-4, TA-9 and TA-3), [thread](t3-thread://v2/9f153a79-495e-4097-8828-c94e65ca43a1/thread:delegated-task:command%3Amcp%3Adfd70e48-97e8-4c6f-adec-5630811e5bf7%3Adelegate-task%3Aa1051ceb-0c2d-41eb-9119-4da9f43b10f6) `5fc244b`
- TA-5 Board view, waiting-on-you list — `feat/TA-5-board` (on TA-8), [thread](t3-thread://v2/9f153a79-495e-4097-8828-c94e65ca43a1/thread:delegated-task:command%3Amcp%3Adfd70e48-97e8-4c6f-adec-5630811e5bf7%3Adelegate-task%3A86d7541e-9184-437d-b8c4-1d61109a6f22) `32296dd`
- TA-10 Board: wider columns and new cards — merged as `9623492`, [thread](t3-thread://v2/9f153a79-495e-4097-8828-c94e65ca43a1/thread:delegated-task:command%3Amcp%3A53e0034f-9e86-4d28-8298-4a7a47446e2d%3Adelegate-task%3Af2358837-86a1-478a-b60c-060bed1358c6)
- TA-7 Docker setup and backups (after TA-3 and TA-8; migrate on container start, backup first) — `feat/TA-7-docker-backups`, [thread](t3-thread://v2/9f153a79-495e-4097-8828-c94e65ca43a1/thread:delegated-task:command%3Amcp%3A53e0034f-9e86-4d28-8298-4a7a47446e2d%3Adelegate-task%3A2a96c062-adf4-466c-b854-c9716f657b6b) Merged as `9b78c2b`.
- TA-11 Fix the label change lost with commas, and keep history in `get_ticket` answers small — `fix/TA-11-labels-history`, [thread](t3-thread://v2/9f153a79-495e-4097-8828-c94e65ca43a1/thread:delegated-task:command%3Amcp%3A53e0034f-9e86-4d28-8298-4a7a47446e2d%3Adelegate-task%3A386e397e-8d0c-4e13-a718-a2d5f36fb662) Merged as `4e7aece`.
- TA-12 Import tools for orchestrators, off unless switched on: keep numbers, dates and comment authors — `feat/TA-12-import-tools` , [thread](t3-thread://v2/9f153a79-495e-4097-8828-c94e65ca43a1/thread:delegated-task:command%3Amcp%3A969f3a17-7d7c-4bc9-8fc1-eef7cc407c26%3Adelegate-task%3A34008b14-35db-4822-afd4-120dd5247558). Merged as `b8d03dc`.
- TA-6 Attachments on tickets: stored in the database, usable from the web page and by agents — `feat/TA-6-attachments`, [thread](t3-thread://v2/9f153a79-495e-4097-8828-c94e65ca43a1/thread:delegated-task:command%3Amcp%3A141f0c02-5f28-4fbf-99de-160623b89707%3Adelegate-task%3A1f2ce21f-35b5-4683-a946-9fbd267bd88e) `e25b0ee`. PNG quality: TA-20. Merged as `be5e67b`.
- TA-13 Stories: create a subtask from the parent, progress on the parent, parent on board cards — `feat/ticket-improvements` (also combines TA-6, TA-14, TA-15, TA-17), [thread](t3-thread://v2/9f153a79-495e-4097-8828-c94e65ca43a1/thread:delegated-task:command%3Amcp%3Ab6758621-4d12-408d-933c-971b2aa829a6%3Adelegate-task%3Ata-13-stories-combined) `74649c4`. Merged as `be5e67b`.
- TA-14 Stay logged in: extend the 30-day login on use — `feat/TA-14-stay-logged-in`, [thread](t3-thread://v2/9f153a79-495e-4097-8828-c94e65ca43a1/thread:delegated-task:command%3Amcp%3Ab6758621-4d12-408d-933c-971b2aa829a6%3Adelegate-task%3Ata-14-stay-logged-in) `31b1b4c`. Merged as `be5e67b`.
- TA-15 Ticket popup layout (after TA-6): move Edit to the top right; visible separators between Relations, Attachments and Activity; show a drop zone over Attachments while files are dragged in. Frontend only. — `feat/TA-15-popup-layout` (on TA-6), [thread](t3-thread://v2/9f153a79-495e-4097-8828-c94e65ca43a1/thread:delegated-task:command%3Amcp%3Ab6758621-4d12-408d-933c-971b2aa829a6%3Adelegate-task%3Ata-15-popup-layout) `f3113b0`. Merged as `be5e67b`.
- TA-17 Meaningful error for requests over about 100 KB — `fix/TA-17-request-too-large`, [thread](t3-thread://v2/9f153a79-495e-4097-8828-c94e65ca43a1/thread:delegated-task:command%3Amcp%3Ab6758621-4d12-408d-933c-971b2aa829a6%3Adelegate-task%3Ata-17-request-too-large) `37ab203`. Merged as `be5e67b`.

## Canceled
