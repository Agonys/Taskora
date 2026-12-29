import { DomainError } from '../common/errors.js';
import { requireOneOf, requireText } from '../common/validation.js';
import {
  type CreateTicketDto,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  type TicketFieldsDto,
} from './tickets.dto.js';

/** Checks and tidies the given fields; the ones left out stay left out. */
export function cleanFields(input: TicketFieldsDto): TicketFieldsDto {
  const fields: TicketFieldsDto = {};

  if (input.title !== undefined) fields.title = requireText(input.title, 'title');
  if (input.description !== undefined) fields.description = input.description;
  if (input.status !== undefined) {
    fields.status = requireOneOf(input.status, TICKET_STATUSES, 'status');
  }
  if (input.priority !== undefined) {
    fields.priority = requireOneOf(input.priority, TICKET_PRIORITIES, 'priority');
  }
  if (input.labels !== undefined) fields.labels = cleanLabels(input.labels);
  if (input.dueDate !== undefined) fields.dueDate = cleanDate(input.dueDate);
  if (input.release !== undefined) fields.release = input.release?.trim() || null;
  if (input.branch !== undefined) fields.branch = input.branch?.trim() || null;
  if (input.threadLink !== undefined) fields.threadLink = input.threadLink?.trim() || null;

  return fields;
}

/** The checked fields of a new ticket, with what is left out filled in. */
export function cleanNewTicket(input: CreateTicketDto) {
  const fields = cleanFields(input);
  // `cleanFields` refuses an empty title; this also refuses a missing one.
  if (!fields.title) throw new DomainError('invalid', 'Give a title.');

  return {
    description: '',
    priority: 'none' as const,
    labels: [],
    ...fields,
    title: fields.title,
    status: fields.status ?? 'Backlog',
  };
}

function cleanLabels(labels: string[]): string[] {
  return [...new Set(labels.map((label) => label.trim()).filter(Boolean))].sort();
}

function cleanDate(value: string | null): string | null {
  if (!value) return null;

  // The round trip refuses dates that don't exist, such as 30 February.
  const date = new Date(`${value}T00:00:00Z`);
  const isDate = !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  if (!isDate) throw new DomainError('invalid', 'Give the due date as YYYY-MM-DD.');

  return value;
}
