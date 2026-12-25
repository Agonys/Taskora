import { api, unwrap, type Schemas } from '#lib/shared/api/client.ts';
import { createResource } from '#lib/shared/api/resource.svelte.ts';

const waiting = createResource(() => unwrap(api.GET('/api/waiting')));

/** The tickets waiting on the user, in every project. The sidebar counts them too. */
export const waitingStore = {
  get isLoaded() {
    return waiting.data !== undefined;
  },
  get error() {
    return waiting.error;
  },
  get all(): Schemas['WaitingTicket'][] {
    return waiting.data ?? [];
  },
  refresh: waiting.refresh,
};
