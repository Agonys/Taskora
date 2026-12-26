import { api, unwrap, type Schemas } from '#lib/shared/api/client.ts';
import { createResource } from '#lib/shared/api/resource.svelte.ts';

const waiting = createResource(() => unwrap(api.GET('/api/waiting')));

/** The tickets waiting on the user. The server answers for every project at once. */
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
  /** Those of one project, which is what the list shows and the sidebar counts. */
  inProject(projectKey: string | undefined): Schemas['WaitingTicket'][] {
    return this.all.filter((ticket) => ticket.key.split('-')[0] === projectKey);
  },
  refresh: waiting.refresh,
};
