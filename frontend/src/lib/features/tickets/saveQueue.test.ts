import { describe, expect, it, vi } from 'vitest';
import { createSaveQueue } from './saveQueue.ts';

describe('createSaveQueue', () => {
  it('starts a save only after the one before, and is idle after the last', async () => {
    const onIdle = vi.fn();
    const queue = createSaveQueue(onIdle);
    const first = Promise.withResolvers<undefined>();
    const second = vi.fn(() => Promise.resolve());

    void queue(() => first.promise);
    const done = queue(second);
    await Promise.resolve();
    expect(second).not.toHaveBeenCalled();

    first.resolve(undefined);
    await done;
    expect(second).toHaveBeenCalledOnce();
    expect(onIdle).toHaveBeenCalledOnce();
  });
});
