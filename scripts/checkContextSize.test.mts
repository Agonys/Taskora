import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkContextSize } from './checkContextSize.mts';

const orchestrator = JSON.stringify({
  type: 'user',
  message: { content: '<command-name>/orchestrator</command-name>' },
});
const reply = (tokens: number) =>
  JSON.stringify({ type: 'assistant', message: { usage: { input_tokens: tokens } } });

test('warns an orchestrator past 150k', () => {
  assert.equal(checkContextSize([orchestrator, reply(160_000)], 0)?.step, 1);
});

test('stays quiet within a step it already warned about', () => {
  assert.equal(checkContextSize([orchestrator, reply(170_000)], 1), null);
});

test('warns again at the next step', () => {
  assert.equal(checkContextSize([orchestrator, reply(176_000)], 1)?.step, 2);
});

test('ignores other threads', () => {
  assert.equal(checkContextSize([reply(300_000)], 0), null);
});
