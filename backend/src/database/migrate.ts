import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import type { Database } from './database.js';

// Two levels up from both `src/database` and `dist/database`.
export const MIGRATIONS_FOLDER = fileURLToPath(new URL('../../drizzle', import.meta.url));

export function migrateDatabase(database: Database, migrationsFolder = MIGRATIONS_FOLDER): void {
  const client = database.$client;

  // Drizzle runs migrations in a transaction, where SQLite ignores the `foreign_keys = OFF` that
  // generated migrations contain. Without this, rebuilding a table would delete the rows that
  // reference it with `ON DELETE CASCADE`.
  client.pragma('foreign_keys = OFF');

  try {
    migrate(database, { migrationsFolder });

    const broken = client.pragma('foreign_key_check') as unknown[];
    if (broken.length) {
      throw new Error(`Migration left broken references: ${JSON.stringify(broken)}`);
    }
  } finally {
    client.pragma('foreign_keys = ON');
  }
}
