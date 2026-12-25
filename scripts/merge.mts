/** `pnpm merge-branch <branch> <reviewed commit> "<commit message>"` */
import { mergeBranch } from './mergeBranch.mts';

const [branch, reviewedCommit, message] = process.argv.slice(2);

if (!branch || !reviewedCommit || !message) {
  console.error('Usage: pnpm merge-branch <branch> <reviewed commit> "<commit message>"');
  process.exit(1);
}

try {
  const merged = mergeBranch({ repo: process.cwd(), branch, reviewedCommit, message });
  console.log(`Merged ${branch} into main as ${merged.slice(0, 7)}. Not pushed.`);
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
