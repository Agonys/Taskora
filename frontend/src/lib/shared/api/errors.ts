import { toast } from 'svelte-sonner';
import { ApiFailure } from './client.ts';

export function errorMessage(error: unknown): string {
  return error instanceof ApiFailure ? error.message : 'The server could not be reached.';
}

/** Runs a change and says why if it fails. Answers whether it worked. */
export async function attempt(change: () => Promise<unknown>): Promise<boolean> {
  try {
    await change();
    return true;
  } catch (error) {
    toast.error(errorMessage(error));
    return false;
  }
}
