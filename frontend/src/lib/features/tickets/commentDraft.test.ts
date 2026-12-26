import { describe, expect, it } from 'vitest';
import { isChanged } from './commentDraft.ts';

const draft = { id: 1, before: '~~~\nx\n~~~', baseline: '```\nx\n```' };

describe('isChanged', () => {
  it('is false for the stored text and for the same text in the style of the editor', () => {
    expect(isChanged({ ...draft, body: draft.before })).toBe(false);
    // As after typing something and taking it back.
    expect(isChanged({ ...draft, body: draft.baseline })).toBe(false);
  });

  it('is true once something else was typed', () => {
    expect(isChanged({ ...draft, body: '```\ny\n```' })).toBe(true);
  });
});
