import { and, eq, inArray, isNotNull, isNull, or, type SQL, sql } from 'drizzle-orm';
import { DomainError } from '../common/errors.js';
import { requireOneOf } from '../common/validation.js';
import { TICKET_STATUSES, type TicketSearch } from './tickets.dto.js';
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

export function checkLimit(limit: number): number {
  if (Number.isInteger(limit) && limit > 0) return limit;

  throw new DomainError('invalid', 'Give a limit of 1 or more.');
}
