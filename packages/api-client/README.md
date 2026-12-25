# api-client

A typed client for the backend's REST API, built on
[openapi-fetch](https://openapi-ts.dev/openapi-fetch/).

```ts
import { createApiClient } from '@taskora/api-client';

const api = createApiClient();
const { data, error } = await api.GET('/api/tickets', { params: { query: { project: 'BIL' } } });
```

`openapi.json` and `src/schema.ts` are generated from the backend; don't edit them. After changing
the API, run `pnpm generate` here and commit the result. `pnpm check` fails while they are stale.
