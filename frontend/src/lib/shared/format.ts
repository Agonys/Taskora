const DATE_TIME = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const DAY = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const DATE = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });

export function formatDateTime(value: string): string {
  return DATE_TIME.format(new Date(value));
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;

  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;

  return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

/** For a `YYYY-MM-DD` date, which has no time zone. */
export function formatDate(value: string): string {
  return DATE.format(new Date(`${value}T00:00:00Z`));
}

/** The day of a timestamp, where the user is. */
export function formatDay(value: string): string {
  return DAY.format(new Date(value));
}

/** Whether a `YYYY-MM-DD` date is before the user's today. */
export function isPastDate(value: string): boolean {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');

  return value < `${now.getFullYear()}-${month}-${day}`;
}
