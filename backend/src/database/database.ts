import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import Sqlite from 'better-sqlite3';
import { type BetterSQLite3Database, drizzle } from 'drizzle-orm/better-sqlite3';
import { addTextSearch } from '../common/textSearch.js';

export type Database = BetterSQLite3Database & { $client: Sqlite.Database };

export function openDatabase(path: string): Database {
  mkdirSync(dirname(path), { recursive: true });

  const client = new Sqlite(path);
  client.pragma('journal_mode = WAL');
  client.pragma('foreign_keys = ON');
  addTextSearch(client);

  return drizzle({ client });
}
