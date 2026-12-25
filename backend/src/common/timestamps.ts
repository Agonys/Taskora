import { DomainError } from './errors.js';

// A date, a time and a zone. Seconds and their fraction can be left out.
const ISO_8601 =
  /^([1-9]\d{3}-\d\d-\d\d)T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d+)?)?(Z|[+-]([01]\d|2[0-3]):[0-5]\d)$/;

/**
 * Checks a timestamp from outside and returns it in UTC, as `toISOString` writes it. All stored
 * timestamps have that form, because they are sorted as strings.
 */
export function requireTimestamp(value: string, field: string): string {
  const day = ISO_8601.exec(value)?.[1];
  // `Date` would turn 30 February into 2 March; the round trip refuses it.
  if (!day || !isDay(day)) {
    throw new DomainError(
      'invalid',
      `Give ${field} as an existing ISO 8601 time with a zone, such as 2025-03-01T14:30:00Z.`,
    );
  }

  const time = new Date(value);
  if (time.getTime() > Date.now()) {
    throw new DomainError('invalid', `${field} can't be in the future.`);
  }

  return time.toISOString();
}

function isDay(value: string): boolean {
  const date = new Date(`${value}T00:00:00Z`);

  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}
