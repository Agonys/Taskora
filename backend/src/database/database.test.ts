import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sql } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase } from './database.js';
import { MIGRATIONS_FOLDER, migrateDatabase } from './migrate.js';

let folder: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'taskora-database-'));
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

describe('openDatabase', () => {
  it('creates the folder of a new database', () => {
    const database = openDatabase(join(folder, 'nested/data/taskora.db'));

    expect(database.get(sql`select 1 as one`)).toEqual({ one: 1 });
    database.$client.close();
  });
});

describe('migrateDatabase', () => {
  it('applies the committed migrations, also a second time', () => {
    const database = openDatabase(join(folder, 'taskora.db'));

    migrateDatabase(database);

    expect(() => {
      migrateDatabase(database);
    }).not.toThrow();
    database.$client.close();
  });

  it('leaves tokens made before project access with all projects', () => {
    const database = openDatabase(join(folder, 'taskora.db'));
    const before = join(folder, 'before');
    cpSync(MIGRATIONS_FOLDER, before, { recursive: true });
    const journalPath = join(before, 'meta/_journal.json');
    const journal = JSON.parse(readFileSync(journalPath, 'utf8')) as { entries: { tag: string }[] };
    const added = journal.entries.findIndex(({ tag }) => tag === '0006_token_project_access');
    writeFileSync(
      journalPath,
      JSON.stringify({ ...journal, entries: journal.entries.slice(0, added) }),
    );
    migrateDatabase(database, before);
    database.run(sql`insert into users (name, password_hash, created_at) values ('a', 'x', 'x')`);
    database.run(
      sql`insert into tokens (user_id, name, role, token_hash, created_at)
          values (1, 'old', 'worker', 'x', 'x')`,
    );

    migrateDatabase(database);

    expect(database.all(sql`select all_projects from tokens`)).toEqual([{ all_projects: 1 }]);
    database.$client.close();
  });

  it('keeps referencing rows when a migration rebuilds a table', () => {
    const database = openDatabase(join(folder, 'taskora.db'));
    const first = [
      'CREATE TABLE parent (id integer PRIMARY KEY);',
      'CREATE TABLE child (parent_id integer REFERENCES parent(id) ON DELETE CASCADE);',
      'INSERT INTO parent VALUES (1);',
      'INSERT INTO child VALUES (1);',
    ];
    const rebuild = [
      'PRAGMA foreign_keys=OFF;',
      'CREATE TABLE new_parent (id integer PRIMARY KEY, name text);',
      'INSERT INTO new_parent (id) SELECT id FROM parent;',
      'DROP TABLE parent;',
      'ALTER TABLE new_parent RENAME TO parent;',
      'PRAGMA foreign_keys=ON;',
    ];

    migrateDatabase(database, writeMigrations(first, rebuild));

    expect(database.all(sql`select parent_id from child`)).toEqual([{ parent_id: 1 }]);
    expect(database.$client.pragma('foreign_keys', { simple: true })).toBe(1);
    database.$client.close();
  });

  it('reports a migration that leaves broken references', () => {
    const database = openDatabase(join(folder, 'taskora.db'));
    const orphan = [
      'CREATE TABLE parent (id integer PRIMARY KEY);',
      'CREATE TABLE child (parent_id integer REFERENCES parent(id));',
      'INSERT INTO child VALUES (1);',
    ];

    expect(() => {
      migrateDatabase(database, writeMigrations(orphan));
    }).toThrow('broken references');
    database.$client.close();
  });
});
