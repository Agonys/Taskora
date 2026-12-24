/**
 * The UserPromptSubmit hook in .claude/settings.json: when an orchestrator thread has grown too
 * large, shows the user a warning and tells the orchestrator to pass it on.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { checkContextSize } from './checkContextSize.mts';

const call = JSON.parse(readFileSync(0, 'utf8')) as { transcript_path: string };
const stepFile = join(tmpdir(), `taskora-context-${basename(call.transcript_path)}.step`);

const warning = checkContextSize(
  readFileSync(call.transcript_path, 'utf8').split('\n'),
  readStep(stepFile),
);

if (warning) {
  writeFileSync(stepFile, String(warning.step));
  console.log(
    JSON.stringify({
      systemMessage: warning.message,
      hookSpecificOutput: {
        hookEventName: 'UserPromptSubmit',
        additionalContext: `${warning.message} Tell the user this in one line at the end of your reply.`,
      },
    }),
  );
}

function readStep(path: string): number {
  try {
    return Number(readFileSync(path, 'utf8'));
  } catch {
    return 0;
  }
}
