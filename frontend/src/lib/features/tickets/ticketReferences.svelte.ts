import { createContext } from 'svelte';
import { api, unwrap } from '#lib/shared/api/client.ts';
import { createResource, keepFresh } from '#lib/shared/api/resource.svelte.ts';
import { referencedPrefixes } from './referencedPrefixes.ts';
import type { TicketIndex } from './ticketBadges.ts';
import { listTickets } from './ticketApi.ts';

const [getTickets, setTickets] = createContext<() => TicketIndex>();

const NONE: TicketIndex = new Map();

/** The tickets of the projects with these key prefixes, as far as there are such projects. */
async function loadTickets(prefixes: string[]): Promise<TicketIndex> {
  if (!prefixes.length) return NONE;
  const projects = await unwrap(api.GET('/api/projects'));
  const lists = await Promise.all(
    projects
      .filter((project) => prefixes.includes(project.key))
      .map((project) => listTickets({ project: project.key })),
  );

  return new Map(lists.flat().map((ticket) => [ticket.key, ticket]));
}

/**
 * Looks up the tickets that the Markdown texts may refer to, for the `Markdown` components below,
 * and keeps their status and title fresh. Call it while a component is being set up.
 */
export function provideTicketReferences(texts: () => string[]): void {
  // A string, so that only a new prefix, not every refresh of the texts, loads again at once.
  const prefixes = $derived(referencedPrefixes(texts()).join(' '));
  const tickets = createResource(() => loadTickets(prefixes ? prefixes.split(' ') : []));
  keepFresh(tickets.refresh);

  setTickets(() => tickets.data ?? NONE);
}

export function referencedTickets(): () => TicketIndex {
  return getTickets();
}
