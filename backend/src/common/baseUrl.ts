import type { IncomingMessage } from 'node:http';

/**
 * The address the caller reached the server by, without a path. The origin check has made sure that
 * it is a local one. The server can't know it otherwise: Docker publishes another port than it
 * listens on.
 */
export function readBaseUrl({ headers }: IncomingMessage): string {
  return `http://${headers.host ?? ''}`;
}
