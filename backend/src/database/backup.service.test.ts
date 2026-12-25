import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Sqlite from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { makeDailyBackup, upgradeDatabase } from './backup.service.js';
import { restoreBackup } from './restore.js';

const NOW = new Date('2026-12-25T10:00:00Z');
const CREATE = ['CREATE TABLE note (body text);', "INSERT INTO note VALUES ('first');"];

let folder: string;
let databasePath: string;
let backups: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'taskora-backup-'));
  databasePath = join(folder, 'data/taskora.db');
  backups = join(folder, 'backups');
  mkdirSync(backups);
});

afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

/** A migrations folder in drizzle-kit's layout, one migration per list of statements. */
function writeMigrations(...migrations: string[][]): string {
  const migrationsFolder = join(folder, 'migrations');
  mkdirSync(join(migrationsFolder, 'meta'), { recursive: true });

  const entries = migrations.map((statements, index) => {
    const tag = `000${index}_test`;
    writeFileSync(
      join(migrationsFolder, `${tag}.sql`),
      statements.join('--> statement-breakpoint'),
    );
    return { idx: index, version: '6', when: index + 1, tag, breakpoints: true };
  });
  writeFileSync(join(migrationsFolder, 'meta/_journal.json'), JSON.stringify({ entries }));

  return migrationsFolder;
}

function upgrade(...migrations: string[][]): void {
  upgradeDatabase(databasePath, backups, writeMigrations(...migrations), NOW);
}

function run(path: string, sql: string): void {
  const client = new Sqlite(path);
  client.exec(sql);
  client.close();
}

function readNotes(path: string): unknown[] {
  const client = new Sqlite(path);
  const notes = client.prepare('SELECT * FROM note').all();
  client.close();

  return notes;
}

describe('upgradeDatabase', () => {
  it('creates a new database without a backup', () => {
    upgrade(CREATE);

    expect(readNotes(databasePath)).toEqual([{ body: 'first' }]);
    expect(readdirSync(backups)).toEqual([]);
  });

  it('backs up the old database before a pending migration', () => {
    upgrade(CREATE);

    upgrade(CREATE, ['ALTER TABLE note ADD title text;']);

    expect(readNotes(databasePath)).toEqual([{ body: 'first', title: null }]);
    expect(readNotes(join(backups, 'taskora-2026-12-25-before-migration-2.db'))).toEqual([
      { body: 'first' },
    ]);
  });

  it('makes no backup when nothing is pending', () => {
    upgrade(CREATE);

    upgrade(CREATE);

    expect(readdirSync(backups)).toEqual([]);
  });

  it.each([
    ['a statement fails', ['DELETE FROM note;', 'SELECT * FROM missing;']],
    [
      'references are left broken',
      [
        'DELETE FROM note;',
        'CREATE TABLE parent (id integer PRIMARY KEY);',
        'CREATE TABLE child (parent_id integer REFERENCES parent(id));',
        'INSERT INTO child VALUES (1);',
      ],
    ],
  ])('leaves the database as it was when %s, also on a second try', (_, migration) => {
    upgrade(CREATE);

    for (let attempt = 0; attempt < 2; attempt += 1) {
      expect(() => {
        upgrade(CREATE, migration);
      }).toThrow();
    }

    expect(readNotes(databasePath)).toEqual([{ body: 'first' }]);
  });

  it('does not migrate when the backup fails', () => {
    upgrade(CREATE);
    rmSync(backups, { recursive: true });

    expect(() => {
      upgrade(CREATE, ['DELETE FROM note;']);
    }).toThrow();
    expect(readNotes(databasePath)).toEqual([{ body: 'first' }]);
  });
});

describe('makeDailyBackup', () => {
  it('includes what is only in the WAL file, once a day', () => {
    upgrade(CREATE);
    const app = new Sqlite(databasePath);
    app.pragma('journal_mode = WAL');
    app.exec("INSERT INTO note VALUES ('second')");

    makeDailyBackup(databasePath, backups, NOW);
    app.exec("INSERT INTO note VALUES ('third')");
    makeDailyBackup(databasePath, backups, NOW);
    app.close();

    expect(readNotes(join(backups, 'taskora-2026-12-25.db'))).toHaveLength(2);
  });

  it('keeps 14 days and leaves other files alone', () => {
    upgrade(CREATE);
    for (const name of ['taskora-2026-12-11.db', 'taskora-2026-12-12.db', 'taskora-import.db']) {
      writeFileSync(join(backups, name), '');
    }

    makeDailyBackup(databasePath, backups, NOW);

    expect(readdirSync(backups).sort()).toEqual([
      'taskora-2026-12-12.db',
      'taskora-2026-12-25.db',
      'taskora-import.db',
    ]);
  });
});

describe('restoreBackup', () => {
  beforeEach(() => {
    upgradeDatabase(databasePath, backups, undefined, NOW);
    run(databasePath, 'CREATE TABLE note (body text); INSERT INTO note VALUES (1);');
    makeDailyBackup(databasePath, backups, NOW);
    run(databasePath, 'DELETE FROM note');
  });

  it('brings the data back and saves the database it replaces', () => {
    const saved = restoreBackup(databasePath, backups, 'taskora-2026-12-25.db', NOW);

    expect(readNotes(databasePath)).toHaveLength(1);
    expect(saved).toBe('taskora-2026-12-25T10-00-00-before-restore.db');
    expect(readNotes(join(backups, String(saved)))).toEqual([]);
  });

  it('refuses while the database is open', () => {
    const app = new Sqlite(databasePath);
    app.pragma('journal_mode = WAL');
    app.prepare('SELECT * FROM note').all();

    expect(() => restoreBackup(databasePath, backups, 'taskora-2026-12-25.db', NOW)).toThrow(
      'Stop Taskora first',
    );
    app.close();
  });

  it('refuses a file that is not a Taskora database', () => {
    run(join(backups, 'other.db'), 'CREATE TABLE other (id integer)');

    expect(() => restoreBackup(databasePath, backups, 'other.db', NOW)).toThrow('not an intact');
    expect(readNotes(databasePath)).toEqual([]);
  });

  it('keeps a damaged database aside', () => {
    writeFileSync(databasePath, 'not a database'.repeat(100));

    const saved = restoreBackup(databasePath, backups, 'taskora-2026-12-25.db', NOW);

    expect(saved).toBeNull();
    expect(existsSync(`${databasePath}.damaged`)).toBe(true);
    expect(readNotes(databasePath)).toHaveLength(1);
  });
});
