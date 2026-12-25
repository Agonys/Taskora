# Conventions

Written so the code can be read and maintained by hand. Change a rule here in the same change that
needs it.

## Layout

- One folder per feature, not per kind. Code moves to `common/` when a second feature needs it.
- Backend: `<feature>.module.ts`, `.controller.ts`, `.service.ts`, `*.dto.ts`, tests beside them.
  Controllers hold no logic. MCP tools and REST controllers call the same services.
- REST controllers use `@ApiController`, which puts them under `/api` behind the login. Their zod
  schemas are in `<feature>.api.dto.ts`; they validate requests and describe the OpenAPI document.
- Frontend: thin `routes/`, `lib/features/<name>/`, `lib/shared/`. Imports go
  `shared` → `features` → `routes`, never between features.
- A feature uses another only through its module, service or DTOs. No import cycles.
- A table lives in `<feature>.schema.ts` and only its feature queries it. Another schema file may
  import it for a foreign key.

## Code

- Full names, small functions, early returns, plain patterns over clever ones.
- Files stay under about 300 lines.
- Strict TypeScript: no `any`, no `!`, named exports, `as const` unions over `enum`.
- Comments say why, not what.

## Data

- The backend owns every data type; the frontend uses types generated from its OpenAPI document.
- Schema changes only through new migrations.
- Services enforce the rules: they take the `Actor` who is calling, check input values and throw
  `DomainError`. Callers check that input has the right types.

## Tests

- Every role rule and every endpoint or MCP tool is tested against a real SQLite database.
- Only tests that can catch a bug; no state shared between tests.

## UI

Tailwind with shadcn-svelte (on Bits UI), svelte-dnd-action for the board, Lucide icons,
svelte-sonner for toasts, mode-watcher for dark mode, Milkdown for the comment editor. Add another
library only when these can't do the job.
