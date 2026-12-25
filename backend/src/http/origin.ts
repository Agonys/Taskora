import type { NextFunction, Request, Response } from 'express';

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

/**
 * Another website open in the browser must not reach the server. Its requests carry its own
 * `Origin`, which has to match the address the server was called by. That address has to be a
 * local one too, or a domain that resolves to this machine would match itself. Agents and scripts
 * send no `Origin`.
 */
export function refuseOtherOrigins(request: Request, response: Response, next: NextFunction): void {
  const { host = '', origin } = request.headers;
  const isOwnOrigin = origin === undefined || isSameAddress(origin, host);
  if (LOCAL_HOST.test(host) && isOwnOrigin) {
    next();
    return;
  }

  response
    .status(403)
    .json({ statusCode: 403, message: 'Requests from other origins are refused. Use localhost.' });
}

function isSameAddress(origin: string, host: string): boolean {
  const address = origin.toLowerCase();

  return address === `http://${host.toLowerCase()}` || address === `https://${host.toLowerCase()}`;
}
