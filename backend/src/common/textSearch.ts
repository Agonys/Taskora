import { type AnyColumn, type SQL, sql } from 'drizzle-orm';

/** `%` and `_` in the searched text are meant literally. */
export function containsText(column: AnyColumn, text: string): SQL {
  const pattern = `%${text.replace(/[\\%_]/g, '\\$&')}%`;

  return sql`${column} like ${pattern} escape '\\'`;
}
