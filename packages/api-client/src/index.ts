import createClient, { type ClientOptions } from 'openapi-fetch';
import type { components, paths } from './schema.js';

export type { components, paths };

/** The data types, by name: `Schemas['Ticket']`. */
export type Schemas = components['schemas'];

/** The page is served by the backend, so paths need no base address. */
export function createApiClient(options: ClientOptions = {}) {
  return createClient<paths>(options);
}
