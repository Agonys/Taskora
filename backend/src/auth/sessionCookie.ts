import type { CookieOptions, Request, Response } from 'express';
import { SESSION_LIFETIME_MS } from './auth.service.js';

const NAME = 'taskora_session';

// Not `secure`: the server is reached over plain HTTP on localhost.
const OPTIONS: CookieOptions = { httpOnly: true, sameSite: 'strict', path: '/api' };

export function readSessionCookie(request: Request): string | null {
  const cookies = request.headers.cookie?.split(';') ?? [];
  const cookie = cookies.map((part) => part.trim()).find((part) => part.startsWith(`${NAME}=`));

  return cookie?.slice(NAME.length + 1) || null;
}

export function setSessionCookie(response: Response, secret: string): void {
  response.cookie(NAME, secret, { ...OPTIONS, maxAge: SESSION_LIFETIME_MS });
}

export function clearSessionCookie(response: Response): void {
  response.clearCookie(NAME, OPTIONS);
}
