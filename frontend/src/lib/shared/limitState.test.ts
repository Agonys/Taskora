import { describe, expect, it } from 'vitest';
import { limitState } from './limitState.ts';

describe('limitState', () => {
  it('is near from exactly 80% of the limit', () => {
    expect(limitState(39, 50)).toBe('below');
    expect(limitState(40, 50)).toBe('near');
  });

  it('is full at the limit, and over a limit that was lowered', () => {
    expect(limitState(49, 50)).toBe('near');
    expect(limitState(50, 50)).toBe('full');
    expect(limitState(51, 50)).toBe('full');
  });
});
