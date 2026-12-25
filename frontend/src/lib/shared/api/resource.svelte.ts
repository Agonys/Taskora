import { errorMessage } from './errors.ts';

/** Agents change things at any time, so what is shown is fetched again this often. */
const REFRESH_MS = 4000;

/** Data from the server that can be fetched again. */
export function createResource<T>(load: () => Promise<T>) {
  let data = $state.raw<T>();
  let error = $state<string>();
  let started = 0;
  let applied = 0;

  async function refresh(): Promise<void> {
    const call = ++started;
    try {
      const result = await load();
      // An answer that was overtaken by a newer one would bring back old data.
      if (call < applied) return;
      applied = call;
      data = result;
      error = undefined;
    } catch (failure) {
      if (call < applied) return;
      applied = call;
      error = errorMessage(failure);
    }
  }

  return {
    get data() {
      return data;
    },
    get error() {
      return error;
    },
    refresh,
  };
}

/**
 * Loads now, again every few seconds, and whenever something `refresh` reads before its first
 * `await` changes. Call it while a component is being set up.
 */
export function keepFresh(refresh: () => Promise<void>): void {
  $effect(() => {
    void refresh();
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, REFRESH_MS);

    return () => {
      clearInterval(timer);
    };
  });
}
