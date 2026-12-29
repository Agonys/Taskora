import { and, asc, desc, gt, inArray, isNotNull, isNull, or, type SQL, sql } from 'drizzle-orm';
import { DomainError } from '../common/errors.js';
import { requireTimestamp } from '../common/timestamps.js';
import { containsText, isText } from '../common/textSearch.js';
import { requireOneOf, requireText } from '../common/validation.js';
import {
  SORT_ORDERS,
  TICKET_PRIORITIES,
  TICKET_SORTS,
  TICKET_STATUSES,
  type TicketSearch,
} from './tickets.dto.js';
import { tickets } from './tickets.schema.js';

/** `labelled` is the condition for `search.label`, which only the labels feature can word. */
export function searchCondition(search: TicketSearch, labelled?: SQL): SQL | undefined {
  const statuses = search.status && [search.status].flat();
  statuses?.forEach((status) => requireOneOf(status, TICKET_STATUSES, 'status'));
  const changedSince =
    search.changedSince === undefined
      ? undefined
      : requireTimestamp(search.changedSince, 'changedSince');
  // An empty one is refused, because listing everything would read as all being in that release.
  const release = search.release === undefined ? undefined : requireText(search.release, 'release');

  return and(
    inArray(tickets.projectId, search.projectIds),
    search.ids && inArray(tickets.id, search.ids),
    search.trash ? isNotNull(tickets.deletedAt) : isNull(tickets.deletedAt),
    statuses && inArray(tickets.status, statuses),
    changedSince ? gt(tickets.updatedAt, changedSince) : undefined,
    labelled,
    release ? isText(tickets.release, release) : undefined,
    search.text ? textCondition(search.text, search.textMatchIds) : undefined,
  );
}

function textCondition(text: string, textMatchIds: number[] = []): SQL | undefined {
  const columns = [tickets.key, tickets.title, tickets.description];

  return or(
    ...columns.map((column) => containsText(column, text)),
    inArray(tickets.id, textMatchIds),
  );
}

// Statuses and priorities sort in the order they are declared in, not alphabetically.
const SORT_VALUES = {
  updatedAt: tickets.updatedAt,
  createdAt: tickets.createdAt,
  key: tickets.number,
  title: sql`${tickets.title} collate nocase`,
  status: rank(tickets.status, TICKET_STATUSES),
  priority: rank(tickets.priority, TICKET_PRIORITIES),
  dueDate: tickets.dueDate,
};

export function searchOrder(search: TicketSearch): SQL[] {
  const sort = requireOneOf(search.sort ?? 'updatedAt', TICKET_SORTS, 'sort');
  const isTimestamp = sort === 'updatedAt' || sort === 'createdAt';
  const order = requireOneOf(search.order ?? (isTimestamp ? 'desc' : 'asc'), SORT_ORDERS, 'order');
  const direction = order === 'asc' ? asc : desc;

  return [
    // Keys count per project.
    ...(sort === 'key' ? [direction(tickets.projectId)] : []),
    // Tickets without a due date come last in either direction.
    ...(sort === 'dueDate' ? [sql`${tickets.dueDate} is null`] : []),
    direction(SORT_VALUES[sort]),
    direction(tickets.id),
  ];
}

function rank(column: typeof tickets.status | typeof tickets.priority, values: readonly string[]) {
  const cases = values.map((value, index) => sql`when ${value} then ${index}`);

  return sql`case ${column} ${sql.join(cases, sql` `)} end`;
}

export function checkLimit(limit: number): number {
  if (Number.isInteger(limit) && limit > 0) return limit;

  throw new DomainError('invalid', 'Give a limit of 1 or more.');
}

export function checkOffset(offset: number): number {
  if (Number.isInteger(offset) && offset >= 0) return offset;

  throw new DomainError('invalid', 'Give an offset of 0 or more.');
}
