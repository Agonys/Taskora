import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkModelChoice } from './checkModelChoice.mts';

const delegate = (model: string, effort: string) =>
  checkModelChoice('mcp__t3-code__delegate_task', {
    target: { model, options: { effort } },
  });

test('allows Sonnet at medium', () => {
  assert.equal(delegate('claude-sonnet-5-6', 'medium'), null);
});

test('blocks Sonnet at high and allows Opus at high', () => {
  assert.notEqual(delegate('claude-sonnet-5-6', 'high'), null);
  assert.equal(delegate('claude-opus-5-6', 'high'), null);
});

test('blocks a model outside the list', () => {
  assert.notEqual(delegate('claude-fable-5-2', 'medium'), null);
});

test('blocks a subagent that names no model', () => {
  assert.notEqual(checkModelChoice('Agent', { prompt: 'look' }), null);
});
