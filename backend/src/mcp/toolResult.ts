import { Logger } from '@nestjs/common';
import type { CallToolResult } from '@modelcontextprotocol/server';
import { DomainError } from '../common/errors.js';

const logger = new Logger('Mcp');

/**
 * Runs a tool. A string is answered as it is, anything else as compact JSON. Only the message of a
 * `DomainError` is meant for the caller, so any other error is logged and kept from it.
 */
export function toolResult(run: () => unknown): CallToolResult {
  try {
    const value = run();
    const text = typeof value === 'string' ? value : JSON.stringify(value);

    return { content: [{ type: 'text', text }] };
  } catch (error) {
    return { content: [{ type: 'text', text: errorText(error) }], isError: true };
  }
}

function errorText(error: unknown): string {
  if (error instanceof DomainError) return error.message;

  logger.error(error);

  return 'The server failed. Try again, and tell the user if it keeps failing.';
}
