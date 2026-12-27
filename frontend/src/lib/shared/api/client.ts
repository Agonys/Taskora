import { createApiClient, type Schemas } from '@taskora/api-client';
import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { page } from '$app/state';

export type { Schemas };

export const api = createApiClient();

// These answer 401 themselves: a wrong password, or the check that sends visitors to the login.
const HANDLE_THEIR_OWN = new Set(['/api/auth/login', '/api/auth/me']);

// A session that ends while the page is open leads back to the login. Only once: the user may
// stay to copy unsaved text, and the next refresh must not ask them again.
let wasSentToLogin = false;

api.use({
  onResponse({ response, schemaPath }) {
    if (HANDLE_THEIR_OWN.has(schemaPath)) return;
    if (response.status !== 401) {
      wasSentToLogin = false;
      return;
    }
    if (wasSentToLogin) return;

    wasSentToLogin = true;
    const next = encodeURIComponent(page.url.pathname + page.url.search);
    void goto(resolve(`/login?next=${next}`));
  },
});

/** A request the server refused, with its explanation. */
export class ApiFailure extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

interface ApiResult<T> {
  data?: T;
  error?: { message: string };
  response: Response;
}

/** The data of a request, or an `ApiFailure`. */
export async function unwrap<T>(request: Promise<ApiResult<T>>): Promise<T> {
  const { data, error, response } = await request;
  if (!response.ok) {
    throw new ApiFailure(error?.message ?? response.statusText, response.status);
  }

  // Empty only for the answers without a body, whose callers ignore it.
  return data as T;
}
