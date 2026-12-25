const DATE_TIME = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const DATE = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });

export function formatDateTime(value: string): string {
  return DATE_TIME.format(new Date(value));
}

/** For a `YYYY-MM-DD` date, which has no time zone. */
export function formatDate(value: string): string {
  return DATE.format(new Date(`${value}T00:00:00Z`));
}
