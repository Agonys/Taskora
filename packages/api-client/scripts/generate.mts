/**
 * Writes `openapi.json` from the backend and `src/schema.ts` from that. With `--check` it writes
 * neither, and fails if one of them is out of date.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import openapiTS, { astToString } from 'openapi-typescript';

const root = join(import.meta.dirname, '..');
const folder = mkdtempSync(join(tmpdir(), 'taskora-openapi-'));
const file = join(folder, 'openapi.json');

try {
  execFileSync('pnpm', ['--filter', '@taskora/backend', 'openapi', file], { stdio: 'inherit' });
  const document = readFileSync(file, 'utf8');
  const types = astToString(await openapiTS(JSON.parse(document)));
  const generated = { 'openapi.json': document, 'src/schema.ts': types };

  if (process.argv.includes('--check')) checkFiles(generated);
  else writeFiles(generated);
} finally {
  rmSync(folder, { recursive: true, force: true });
}

function writeFiles(files: Record<string, string>): void {
  for (const [path, content] of Object.entries(files)) writeFileSync(join(root, path), content);
}

function checkFiles(files: Record<string, string>): void {
  const stale = Object.entries(files)
    .filter(([path, content]) => readFileSync(join(root, path), 'utf8') !== content)
    .map(([path]) => path);
  if (!stale.length) return;

  console.error(`Stale: ${stale.join(', ')}. Run "pnpm generate" in packages/api-client.`);
  process.exitCode = 1;
}
