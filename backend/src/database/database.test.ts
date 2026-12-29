import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sql } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type Database, openDatabase } from './database.js';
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

/** A copy of the committed migrations that ends before the given one. */
function migrationsBefore(tag: string): string {
  const migrationsFolder = join(folder, 'before');
  cpSync(MIGRATIONS_FOLDER, migrationsFolder, { recursive: true });
  const journalPath = join(migrationsFolder, 'meta/_journal.json');
  const journal = JSON.parse(readFileSync(journalPath, 'utf8')) as { entries: { tag: string }[] };
  const entries = journal.entries.slice(
    0,
    journal.entries.findIndex((entry) => entry.tag === tag),
  );
  writeFileSync(journalPath, JSON.stringify({ ...journal, entries }));

  return migrationsFolder;
}

function addUser(database: Database): void {
  database.run(sql`insert into users (name, password_hash, created_at) values ('a', 'x', 'x')`);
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
    migrateDatabase(database, migrationsBefore('0006_token_project_access'));
    addUser(database);
    database.run(
      sql`insert into tokens (user_id, name, role, token_hash, created_at)
          values (1, 'old', 'worker', 'x', 'x')`,
    );

    migrateDatabase(database);

    expect(database.all(sql`select all_projects from tokens`)).toEqual([{ all_projects: 1 }]);
    database.$client.close();
  });

  it('keeps tokens made before signing in, with their projects', () => {
    const database = openDatabase(join(folder, 'taskora.db'));
    migrateDatabase(database, migrationsBefore('0007_oauth_sign_in'));
    addUser(database);
    database.run(
      sql`insert into projects (user_id, name, key_prefix, created_at)
          values (1, 'Billing', 'BIL', 'x')`,
    );
    database.run(
      sql`insert into tokens (user_id, name, role, token_hash, created_at, revoked_at)
          values (1, 'old', 'worker', 'hash', 'x', 'y')`,
    );
    database.run(sql`insert into token_projects (token_id, project_id) values (1, 1)`);

    migrateDatabase(database);

    expect(database.all(sql`select * from tokens`)).toEqual([
      {
        id: 1,
        user_id: 1,
        name: 'old',
        role: 'worker',
        token_hash: 'hash',
        created_at: 'x',
        all_projects: 0,
        revoked_at: 'y',
        expires_at: null,
      },
    ]);
    expect(database.all(sql`select * from token_projects`)).toHaveLength(1);
    database.$client.close();
  });

  it('carries the labels on tickets over to the labels of their projects', () => {
    const database = openDatabase(join(folder, 'taskora.db'));
    migrateDatabase(database, migrationsBefore('0009_labels'));
    addUser(database);
    database.run(
      sql`insert into projects (user_id, name, key_prefix, created_at)
          values (1, 'Billing', 'BIL', 'x'), (1, 'Web', 'WEB', 'x')`,
    );
    const addTicket = (projectId: number, key: string, labels: string[]) => {
      database.run(
        sql`insert into tickets (project_id, number, key, title, description, status, priority,
              labels, created_at, updated_at)
            values (${projectId}, ${Number(key.slice(4))}, ${key}, 't', '', 'Todo', 'none',
              ${JSON.stringify(labels)}, 'x', 'x')`,
      );
    };
    addTicket(1, 'BIL-1', ['a, "b"', 'bug', 'Bug', 'łódź']);
    addTicket(1, 'BIL-2', ['bug']);
    addTicket(1, 'BIL-3', []);
    addTicket(2, 'WEB-1', ['bug']);

    migrateDatabase(database);

    expect(
      database.all(
        sql`select tickets.key, projects.key_prefix, labels.name from ticket_labels
            join tickets on tickets.id = ticket_labels.ticket_id
            join labels on labels.id = ticket_labels.label_id
            join projects on projects.id = labels.project_id
            order by tickets.key, labels.name`,
      ),
    ).toEqual([
      { key: 'BIL-1', key_prefix: 'BIL', name: 'Bug' },
      { key: 'BIL-1', key_prefix: 'BIL', name: 'a, "b"' },
      { key: 'BIL-1', key_prefix: 'BIL', name: 'bug' },
      { key: 'BIL-1', key_prefix: 'BIL', name: 'łódź' },
      { key: 'BIL-2', key_prefix: 'BIL', name: 'bug' },
      { key: 'WEB-1', key_prefix: 'WEB', name: 'bug' },
    ]);
    expect(database.all(sql`select count(*) as n from labels`)).toEqual([{ n: 5 }]);
    database.$client.close();
  });

  it('keeps tickets made before releases, without one', () => {
    const database = openDatabase(join(folder, 'taskora.db'));
    migrateDatabase(database, migrationsBefore('0010_ticket_release'));
    addUser(database);
    database.run(
      sql`insert into projects (user_id, name, key_prefix, created_at)
          values (1, 'Billing', 'BIL', 'x')`,
    );
    database.run(
      sql`insert into tickets (project_id, number, key, title, description, status, priority,
            branch, created_at, updated_at)
          values (1, 1, 'BIL-1', 't', 'd', 'Todo', 'none', 'main', 'x', 'x')`,
    );

    migrateDatabase(database);

    expect(database.all(sql`select key, description, branch, release from tickets`)).toEqual([
      { key: 'BIL-1', description: 'd', branch: 'main', release: null },
    ]);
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
