import type { IncomingMessage } from 'node:http';

/** The token of an `Authorization: Bearer <token>` header, or an empty string. */
export function readBearerToken({ headers }: IncomingMessage): string {
  return /^Bearer +(\S+)$/i.exec(headers.authorization ?? '')?.[1] ?? '';
}
