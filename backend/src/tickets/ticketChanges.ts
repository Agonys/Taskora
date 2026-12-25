import type { ActivityChange } from '../activity/activity.dto.js';
import type { TicketFieldsDto, TicketRecord, TicketStatus } from './tickets.dto.js';

/** What differs between the ticket and the new values, as history entries. */
export function listChanges(ticket: TicketRecord, fields: TicketFieldsDto): ActivityChange[] {
  const names = Object.keys(fields) as (keyof TicketFieldsDto)[];

  return names
    .map((field) => ({
      field,
      oldValue: toHistoryValue(ticket[field]),
      newValue: toHistoryValue(fields[field]),
    }))
    .filter((change) => change.oldValue !== change.newValue);
}

function toHistoryValue(value: string | string[] | null | undefined): string | null {
  if (Array.isArray(value)) return value.map(quoteIfAmbiguous).join(', ');

  return value ?? null;
}

// Without quotes, the labels `a, b` would read, and compare, the same as the labels `a` and `b`.
function quoteIfAmbiguous(label: string): string {
  return /[,"]/.test(label) ? JSON.stringify(label) : label;
}

interface StatusDates {
  startedAt: string | null;
  completedAt: string | null;
}

/** `startedAt` keeps the first start; `completedAt` only lasts while the ticket is done. */
export function datesForStatus(
  status: TicketStatus,
  before: StatusDates,
  now: string,
): StatusDates {
  const startedAt = status === 'In Progress' ? (before.startedAt ?? now) : before.startedAt;
  const completedAt = status === 'Done' ? (before.completedAt ?? now) : null;

  return { startedAt, completedAt };
}
