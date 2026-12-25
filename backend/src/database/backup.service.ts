/**
 * Backups and the upgrade before a start, for the copy in daily use. Backups are always made with
 * `VACUUM INTO`: a plain copy of a database in use can be missing what is still in its WAL file.
 */
import { existsSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import Sqlite from 'better-sqlite3';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import { openDatabase } from './database.js';
import { MIGRATIONS_FOLDER, migrateDatabase } from './migrate.js';

const KEPT_DAYS = 14;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const BACKUP_NAME = /^taskora-(\d{4}-\d{2}-\d{2}).*\.db$/;

/** Writes a consistent copy of the database to `target`, replacing what is there. */
export function backupDatabase(databasePath: string, target: string): void {
  // Under another name first, so that an interrupted backup never looks like a finished one.
  const partial = `${target}.partial`;
  rmSync(partial, { force: true });

  const client = new Sqlite(databasePath, { fileMustExist: true });
  try {
    client.prepare('VACUUM INTO ?').run(partial);
  } finally {
    client.close();
  }

  renameSync(partial, target);
}

/** Puts the database file `source` in place of the database, which must not be in use. */
export function replaceDatabase(source: string, databasePath: string): void {
  // A WAL file left beside the new database would be read as part of it.
  rmSync(`${databasePath}-wal`, { force: true });
  rmSync(`${databasePath}-shm`, { force: true });
  renameSync(source, databasePath);
}

/**
 * Applies pending migrations, after backing up. They run on a copy that replaces the database only
 * when all of them succeeded, so a failure, or a stop halfway, leaves the database as it was.
 */
export function upgradeDatabase(
  databasePath: string,
  backupFolder: string,
  migrationsFolder = MIGRATIONS_FOLDER,
  now = new Date(),
): void {
  const migrations = readMigrationFiles({ migrationsFolder });
  const isNew = !existsSync(databasePath);
  const lastApplied = isNew ? 0 : readLastMigration(databasePath);
  if (!migrations.some((migration) => migration.folderMillis > lastApplied)) return;

  const upgraded = `${databasePath}.upgrading`;
  for (const suffix of ['', '-wal', '-shm']) rmSync(`${upgraded}${suffix}`, { force: true });

  if (!isNew) {
    const name = `taskora-${day(now)}-before-migration-${migrations.length}.db`;
    backupDatabase(databasePath, join(backupFolder, name));
    console.log(`Backed up to ${name} before migrating.`);
    backupDatabase(databasePath, upgraded);
  }

  const database = openDatabase(upgraded);
  try {
    migrateDatabase(database, migrationsFolder);
  } finally {
    database.$client.close();
  }

  // Closing the last connection moves what is in the old WAL file into the old database.
  if (!isNew) new Sqlite(databasePath).close();
  replaceDatabase(upgraded, databasePath);
}

/** Makes today's backup if there is none yet, and deletes those older than 14 days. */
export function makeDailyBackup(
  databasePath: string,
  backupFolder: string,
  now = new Date(),
): void {
  const target = join(backupFolder, `taskora-${day(now)}.db`);
  if (!existsSync(target)) backupDatabase(databasePath, target);

  const oldestKept = day(new Date(now.getTime() - (KEPT_DAYS - 1) * DAY_MS));
  for (const name of readdirSync(backupFolder)) {
    const date = BACKUP_NAME.exec(name)?.[1];
    if (date && date < oldestKept) rmSync(join(backupFolder, name));
  }
}

/** Looks every hour, because a computer that was asleep or off would miss a fixed time. */
export function keepDailyBackups(databasePath: string, backupFolder: string): void {
  function run(): void {
    try {
      makeDailyBackup(databasePath, backupFolder);
    } catch (error) {
      console.error('The daily backup failed:', error);
    }
  }

  run();
  setInterval(run, HOUR_MS).unref();
}

/** The date in UTC, as in `2026-12-25`. */
function day(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** When the newest applied migration was generated, or 0 if none is applied. */
function readLastMigration(databasePath: string): number {
  const client = new Sqlite(databasePath, { fileMustExist: true });
  try {
    const table = client
      .prepare("SELECT 1 FROM sqlite_master WHERE name = '__drizzle_migrations'")
      .get();
    if (!table) return 0;

    const newest = client.prepare('SELECT max(created_at) FROM __drizzle_migrations').pluck().get();
    return Number(newest ?? 0);
  } finally {
    client.close();
  }
}
