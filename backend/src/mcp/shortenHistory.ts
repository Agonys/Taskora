import type { ActivityDto } from '../activity/activity.dto.js';

const LONGEST_VALUE = 100;
const EXCERPT_LENGTH = 80;

/** Cuts long old and new values, so that a much edited description doesn't fill the answer. */
export function shortenHistory(history: ActivityDto[]): ActivityDto[] {
  return history.map((entry) => ({
    ...entry,
    oldValue: shorten(entry.oldValue),
    newValue: shorten(entry.newValue),
  }));
}

function shorten(value: string | null): string | null {
  if (value === null || value.length <= LONGEST_VALUE) return value;

  return `${value.slice(0, EXCERPT_LENGTH)}… (${value.length} characters)`;
}
