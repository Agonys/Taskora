import { DomainError } from './errors.js';

export function requireText(value: string, field: string): string {
  const text = value.trim();
  if (!text) throw new DomainError('invalid', `Give a ${field}; it can't be empty.`);

  return text;
}

/** TypeScript types don't hold for input from outside, so allowed values are checked. */
export function requireOneOf<T extends string>(value: T, allowed: readonly T[], field: string): T {
  if (allowed.includes(value)) return value;

  throw new DomainError('invalid', `Use one of these as ${field}: ${allowed.join(', ')}.`);
}
