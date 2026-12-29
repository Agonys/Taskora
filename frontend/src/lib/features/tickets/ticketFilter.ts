import type { Schemas } from '#lib/shared/api/client.ts';
import { STATUSES } from './fields.ts';

export type TicketFilter = {
  statuses: readonly Schemas['TicketStatus'][];
  labels: readonly string[];
};

/**
 * The tickets with any of the statuses and any of the labels. An empty choice filters nothing.
 * Done here because the API takes only one of each.
 */
export function filterTickets(
  tickets: Schemas['ListedTicket'][],
  { statuses, labels }: TicketFilter,
): Schemas['ListedTicket'][] {
  return tickets.filter(
    (ticket) =>
      (!statuses.length || statuses.includes(ticket.status)) &&
      (!labels.length || ticket.labels.some((label) => labels.includes(label))),
  );
}

/** The board's columns: those of the ticked statuses, in the order of the workflow, or all. */
export function shownColumns(statuses: TicketFilter['statuses']): Schemas['TicketStatus'][] {
  return STATUSES.filter((status) => !statuses.length || statuses.includes(status));
}
