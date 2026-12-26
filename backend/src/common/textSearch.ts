import type Sqlite from 'better-sqlite3';
import { type AnyColumn, type SQL, sql } from 'drizzle-orm';

/**
 * SQLite's own `like` and `lower` ignore the case of ASCII letters only, so the comparison is done
 * here. Upper case, because lower case writes the Greek sigma differently at the end of a word.
 */
export function addTextSearch(client: Sqlite.Database): void {
  client.function('contains_text', { deterministic: true }, (value, text) =>
    Number(String(value).toUpperCase().includes(String(text).toUpperCase())),
  );
}

export function containsText(column: AnyColumn, text: string): SQL {
  return sql`contains_text(${column}, ${text})`;
}
