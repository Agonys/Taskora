export type ErrorCode =
  'invalid' | 'forbidden' | 'not_found' | 'conflict' | 'too_large' | 'too_many';

/** A refused request. The message says what to do instead, and is safe to show the caller. */
export class DomainError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}
