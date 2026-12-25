/** Fails when a workspace package has no `check` script, which `pnpm -r` would skip silently. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const folders = ['backend', 'frontend', ...readdirSync('packages').map((name) => join('packages', name))];

const unchecked = folders.filter((folder) => {
  const manifest = join(folder, 'package.json');
  if (!existsSync(manifest)) return false;

  return !JSON.parse(readFileSync(manifest, 'utf8')).scripts?.check;
});

if (unchecked.length) {
  console.error(`No "check" script in: ${unchecked.join(', ')}`);
  process.exit(1);
}
