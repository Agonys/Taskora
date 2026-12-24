/**
 * The PreToolUse hook in .claude/settings.json: reads the tool call Claude Code sends on stdin
 * and blocks it (exit 2, the reason on stderr, which Claude reads) when it breaks the model list.
 */
import { readFileSync } from 'node:fs';
import { checkModelChoice } from './checkModelChoice.mts';

const call = JSON.parse(readFileSync(0, 'utf8')) as { tool_name: string; tool_input: unknown };
const problem = checkModelChoice(call.tool_name, call.tool_input);

if (problem) {
  console.error(problem);
  process.exit(2);
}
