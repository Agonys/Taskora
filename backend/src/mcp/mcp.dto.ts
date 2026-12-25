import type { IncomingMessage } from 'node:http';

/** A request whose JSON body Nest may already have read. */
export interface McpRequestDto extends IncomingMessage {
  body?: unknown;
}
