import { HttpStatus } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

/**
 * Answers a body that the parser refused as too large. Its own answer leaves out the limit, and the
 * body was not read, so this is the same plain JSON for the API and for MCP.
 */
export function explainTooLargeBody(
  error: unknown,
  _request: Request,
  response: Response,
  next: NextFunction,
): void {
  if (!isTooLarge(error)) {
    next(error);
    return;
  }

  const statusCode = HttpStatus.PAYLOAD_TOO_LARGE;
  const kilobytes = Math.floor(error.limit / 1024);
  response.status(statusCode).json({
    statusCode,
    message:
      `The request is too large: the limit is ${String(kilobytes)} KB for the whole request. ` +
      'Shorten the text, or split it into several comments.',
  });
}

/** How the body parser marks its refusal; `limit` is in bytes. */
function isTooLarge(error: unknown): error is { type: 'entity.too.large'; limit: number } {
  return error instanceof Error && 'type' in error && error.type === 'entity.too.large';
}
