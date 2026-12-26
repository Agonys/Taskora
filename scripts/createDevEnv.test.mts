import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type TestContext, test } from 'node:test';

const script = join(import.meta.dirname, 'createDevEnv.mts');

/** A folder with the backend's real example file, where the script can run. */
function createFolder(context: TestContext) {
  const folder = mkdtempSync(join(tmpdir(), 'dev-env-test-'));
  context.after(() => rmSync(folder, { recursive: true, force: true }));
  mkdirSync(join(folder, 'backend'));
  const example = readFileSync(join(import.meta.dirname, '../backend/.env.example'), 'utf8');
  writeFileSync(join(folder, 'backend/.env.example'), example);

  return {
    create: () => execFileSync('node', [script], { cwd: folder, stdio: 'pipe' }),
    read: () => readFileSync(join(folder, 'backend/.env'), 'utf8'),
    write: (text: string) => writeFileSync(join(folder, 'backend/.env'), text),
  };
}

test('creates a missing .env with a password', (context) => {
  const { create, read } = createFolder(context);

  create();

  assert.match(read(), /^DEFAULT_USER_PASSWORD=[\w-]{16}$/m);
});

test('never overwrites an existing .env', (context) => {
  const { create, read, write } = createFolder(context);
  write('DATABASE_PATH=./mine.db\n');

  create();

  assert.equal(read(), 'DATABASE_PATH=./mine.db\n');
});
