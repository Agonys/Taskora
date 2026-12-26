/**
 * Squash-merges a reviewed branch into main, but only if the checks pass on the result. All the
 * work happens in a temporary worktree, so a failure leaves main and the user's files untouched.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const OUTPUT_LINES_ON_FAILURE = 40;
// Node's default of 1 MB fails a command that passed but printed more.
const MAX_OUTPUT_BYTES = 64 * 1024 * 1024;

export interface Merge {
  repo: string;
  branch: string;
  reviewedCommit: string;
  message: string;
}

/** Returns the new commit on main. */
export function mergeBranch({ repo, branch, reviewedCommit, message }: Merge): string {
  const git = (...args: string[]) => run(repo, 'git', args);

  if (git('branch', '--show-current') !== 'main') throw new Error('Check out main first.');

  const tip = git('rev-parse', branch);
  if (tip !== git('rev-parse', reviewedCommit)) {
    throw new Error(`${branch} is at ${tip.slice(0, 7)}, not the reviewed ${reviewedCommit}.`);
  }

  const folder = mkdtempSync(join(tmpdir(), 'taskora-merge-'));

  try {
    git('worktree', 'add', '--quiet', '--detach', folder, 'main');
    run(folder, 'git', ['merge', '--squash', '--quiet', tip]);
    run(folder, 'pnpm', ['install', '--frozen-lockfile']);
    run(folder, 'pnpm', ['check']);
    run(folder, 'git', ['commit', '--quiet', '--message', message]);

    const merged = run(folder, 'git', ['rev-parse', 'HEAD']);
    git('merge', '--ff-only', '--quiet', merged);
    git('branch', '--quiet', '-D', branch);

    return merged;
  } finally {
    rmSync(folder, { recursive: true, force: true });
    git('worktree', 'prune');
  }
}

/** Quiet on success; a failure carries only the end of the output, to keep agent context small. */
function run(folder: string, command: string, args: string[]): string {
  try {
    const output = execFileSync(command, args, {
      cwd: folder,
      encoding: 'utf8',
      stdio: 'pipe',
      maxBuffer: MAX_OUTPUT_BYTES,
    });

    return output.trim();
  } catch (error) {
    const { stdout = '', stderr = '' } = error as { stdout?: string; stderr?: string };
    const tail = `${stdout}\n${stderr}`.trim().split('\n').slice(-OUTPUT_LINES_ON_FAILURE);

    throw new Error(`${command} ${args.join(' ')} failed:\n${tail.join('\n')}`);
  }
}
