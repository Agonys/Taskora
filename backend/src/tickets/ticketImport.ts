import { DomainError } from '../common/errors.js';
import { requireTimestamp } from '../common/timestamps.js';
import type { ImportTicketDto, TicketStatus } from './tickets.dto.js';

// Far above any real tracker; a mistyped number would otherwise move the count for good.
const HIGHEST_NUMBER = 1_000_000;

export function requireTicketNumber(number: number): number {
  if (Number.isInteger(number) && number >= 1 && number <= HIGHEST_NUMBER) return number;

  throw new DomainError('invalid', `Give a number from 1 to ${HIGHEST_NUMBER}.`);
}

/** The dates the ticket had before. What isn't given stays empty instead of being made up. */
export function importedDates(input: ImportTicketDto, status: TicketStatus) {
  const createdAt = requireTimestamp(input.createdAt, 'createdAt');
  const updatedAt =
    input.updatedAt === undefined ? createdAt : requireTimestamp(input.updatedAt, 'updatedAt');
  if (updatedAt < createdAt) {
    throw new DomainError('invalid', "updatedAt can't be before createdAt.");
  }
  if (input.completedAt !== undefined && status !== 'Done') {
    throw new DomainError('invalid', 'completedAt is only for tickets with status Done.');
  }

  return {
    createdAt,
    updatedAt,
    startedAt:
      input.startedAt === undefined ? null : requireTimestamp(input.startedAt, 'startedAt'),
    completedAt:
      input.completedAt === undefined ? null : requireTimestamp(input.completedAt, 'completedAt'),
  };
}
