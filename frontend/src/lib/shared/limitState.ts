export type LimitState = 'below' | 'near' | 'full';

/** How close a count or a size is to its upload limit: near from 80% of it. */
export function limitState(used: number, limit: number): LimitState {
  if (used >= limit) return 'full';
  // In whole numbers, so that exactly 80% counts.
  return used * 5 >= limit * 4 ? 'near' : 'below';
}
