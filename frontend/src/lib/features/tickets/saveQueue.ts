/**
 * Runs saves one after another, so that they reach the server in the order they were made.
 * `onIdle` is called when the last of them has finished. A save handles its own errors.
 */
export function createSaveQueue(onIdle: () => void) {
  let last = Promise.resolve();
  let waiting = 0;

  return function add(save: () => Promise<void>): Promise<void> {
    waiting += 1;
    last = last.then(save).finally(() => {
      waiting -= 1;
      if (waiting === 0) onIdle();
    });

    return last;
  };
}
