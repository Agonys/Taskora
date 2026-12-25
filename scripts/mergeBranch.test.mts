import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type TestContext, test } from 'node:test';
import { mergeBranch } from './mergeBranch.mts';

/** A repo whose check fails when the file `broken` exists, with one commit on `feat/x`. */
function createRepo(context: TestContext, file: string) {
  const repo = mkdtempSync(join(tmpdir(), 'merge-test-'));
  context.after(() => rmSync(repo, { recursive: true, force: true }));

  const run = (command: string, ...args: string[]) =>
    execFileSync(command, args, { cwd: repo, encoding: 'utf8', stdio: 'pipe' }).trim();
  const check = `node -e "process.exit(require('node:fs').existsSync('broken') ? 1 : 0)"`;

  writeFileSync(join(repo, 'package.json'), JSON.stringify({ scripts: { check } }));
  run('pnpm', 'install');
  writeFileSync(join(repo, '.gitignore'), 'node_modules/\n');
  run('git', 'init', '--quiet', '--initial-branch', 'main');
  run('git', 'config', 'user.name', 'Test');
  run('git', 'config', 'user.email', 'test@example.com');
  run('git', 'add', '-A');
  run('git', 'commit', '--quiet', '-m', 'start');
  run('git', 'switch', '--quiet', '-c', 'feat/x');
  writeFileSync(join(repo, file), 'x');
  run('git', 'add', file);
  run('git', 'commit', '--quiet', '-m', 'work');
  const reviewedCommit = run('git', 'rev-parse', 'HEAD');
  run('git', 'switch', '--quiet', 'main');

  return { run, merge: { repo, branch: 'feat/x', reviewedCommit, message: 'feat: x' } };
}

test('merges a passing branch as one commit and deletes it', (context) => {
  const { run, merge } = createRepo(context, 'feature');

  mergeBranch(merge);

  assert.equal(run('git', 'log', '--format=%s', '-1'), 'feat: x');
  assert.equal(run('git', 'branch', '--list', 'feat/x'), '');
});

test('leaves main untouched when the check fails', (context) => {
  const { run, merge } = createRepo(context, 'broken');

  assert.throws(() => mergeBranch(merge), /pnpm check failed/);

  assert.equal(run('git', 'log', '--format=%s', '-1'), 'start');
  assert.equal(run('git', 'status', '--porcelain'), '');
});

test('refuses a branch that moved after review', (context) => {
  const { merge } = createRepo(context, 'feature');

  assert.throws(() => mergeBranch({ ...merge, reviewedCommit: 'main' }), /not the reviewed/);
});
