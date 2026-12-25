import { copyFileSync, existsSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import Sqlite, { SqliteError } from 'better-sqlite3';
import { backupDatabase, replaceDatabase } from './backup.service.js';

/**
 * Replaces the database with a backup from the backup folder. The current database is saved there
 * first. Returns the name it was saved under, or `null` if there was nothing that could be saved.
 */
export function restoreBackup(
  databasePath: string,
  backupFolder: string,
  name: string,
  now = new Date(),
): string | null {
  const source = join(backupFolder, name);
  assertIsBackup(source);

  const saved = existsSync(databasePath) ? saveCurrent(databasePath, backupFolder, now) : null;

  const restored = `${databasePath}.restoring`;
  copyFileSync(source, restored);
  replaceDatabase(restored, databasePath);

  return saved;
}

function assertIsBackup(path: string): void {
  const client = new Sqlite(path, { readonly: true, fileMustExist: true });
  try {
    const isIntact = client.pragma('integrity_check', { simple: true }) === 'ok';
    const isTaskora = client
      .prepare("SELECT 1 FROM sqlite_master WHERE name = '__drizzle_migrations'")
      .get();
    if (!isIntact || !isTaskora) throw new Error(`${path} is not an intact Taskora database.`);
  } finally {
    client.close();
  }
}

function saveCurrent(databasePath: string, backupFolder: string, now: Date): string | null {
  const time = now.toISOString().slice(0, 19).replaceAll(':', '-');
  const name = `taskora-${time}-before-restore.db`;

  try {
    assertNotInUse(databasePath);
    backupDatabase(databasePath, join(backupFolder, name));
    return name;
  } catch (error) {
    const isDamaged = error instanceof SqliteError && /^SQLITE_(CORRUPT|NOTADB)/.test(error.code);
    if (!isDamaged) throw error;

    // A damaged database is a reason to restore, so it is kept aside instead.
    renameSync(databasePath, `${databasePath}.damaged`);
    return null;
  }
}

function assertNotInUse(databasePath: string): void {
  const client = new Sqlite(databasePath, { fileMustExist: true, timeout: 1000 });
  try {
    // Refused while any other connection has the database open.
    client.pragma('locking_mode = EXCLUSIVE');
    client.exec('BEGIN EXCLUSIVE; COMMIT');
  } catch (error) {
    if (error instanceof SqliteError && error.code.startsWith('SQLITE_BUSY')) {
      throw new Error('The database is in use. Stop Taskora first.', { cause: error });
    }
    throw error;
  } finally {
    client.close();
  }
}
