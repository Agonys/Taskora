import { and, asc, desc, eq, inArray, isNotNull, isNull, or, type SQL, sql } from 'drizzle-orm';
import { DomainError } from '../common/errors.js';
import { requireOneOf } from '../common/validation.js';
import {
  SORT_ORDERS,
  TICKET_PRIORITIES,
  TICKET_SORTS,
  TICKET_STATUSES,
  type TicketSearch,
} from './tickets.dto.js';
import { tickets } from './tickets.schema.js';

export function searchCondition(search: TicketSearch): SQL | undefined {
  if (search.status) requireOneOf(search.status, TICKET_STATUSES, 'status');

  return and(
    inArray(tickets.projectId, search.projectIds),
    search.ids && inArray(tickets.id, search.ids),
    search.trash ? isNotNull(tickets.deletedAt) : isNull(tickets.deletedAt),
    search.status && eq(tickets.status, search.status),
    search.label
      ? sql`exists (select 1 from json_each(${tickets.labels}) where value = ${search.label})`
      : undefined,
    search.text ? textCondition(search.text) : undefined,
  );
}

function textCondition(text: string): SQL | undefined {
  // `%` and `_` in the searched text are meant literally.
  const pattern = `%${text.replace(/[\\%_]/g, '\\$&')}%`;
  const columns = [tickets.key, tickets.title, tickets.description];

  return or(...columns.map((column) => sql`${column} like ${pattern} escape '\\'`));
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
