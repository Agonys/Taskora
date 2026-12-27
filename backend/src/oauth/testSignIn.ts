import { createHash } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import type { ApproveConnectionDto, TokenResponseDto } from './oauth.dto.js';
import { ALL_PROJECTS, type logInToApp } from '../testApp.js';

// A client that signs in, for tests. It registers itself, so nothing is fetched from the internet.

export const REDIRECT_URI = 'http://localhost:53473/callback';
export const VERIFIER = 'v'.repeat(43);
export const HOST = '127.0.0.1:2137';
const BASE_URL = `http://${HOST}`;

export type Web = Awaited<ReturnType<typeof logInToApp>>;

/** The client's authorization request, with some parameters changed or, if undefined, left out. */
export function authorizationQuery(
  clientId: string,
  changes: Record<string, string | undefined> = {},
): string {
  const parameters = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: REDIRECT_URI,
    code_challenge: createHash('sha256').update(VERIFIER).digest('base64url'),
    code_challenge_method: 'S256',
    state: 'some state',
    resource: `${BASE_URL}/mcp`,
  });
  for (const [name, value] of Object.entries(changes)) {
    if (value === undefined) parameters.delete(name);
    else parameters.set(name, value);
  }

  return parameters.toString();
}

export async function register(app: INestApplication<App>, redirectUris = [REDIRECT_URI]) {
  const response = await request(app.getHttpServer())
    .post('/oauth/register')
    .send({ client_name: 'Claude Code (taskora-bil)', redirect_uris: redirectUris })
    .expect(201);

  return (response.body as { client_id: string }).client_id;
}

/** The code the client gets after the user approves. */
export async function approve(
  web: Web,
  clientId: string,
  choice: Partial<ApproveConnectionDto> = {},
): Promise<string> {
  const response = await web
    .post('/api/connections')
    .set('Host', HOST)
    .send({
      request: authorizationQuery(clientId),
      name: 'Claude Code',
      role: 'worker',
      projectAccess: ALL_PROJECTS,
      ...choice,
    })
    .expect(201);
  const { redirectUrl } = response.body as { redirectUrl: string };

  return new URL(redirectUrl).searchParams.get('code') ?? '';
}

export function requestTokens(app: INestApplication<App>, body: Record<string, string>) {
  return request(app.getHttpServer())
    .post('/oauth/token')
    .set('Host', HOST)
    .type('form')
    .send({ resource: `${BASE_URL}/mcp`, ...body });
}

export function redeem(
  app: INestApplication<App>,
  clientId: string,
  code: string,
  changes: Record<string, string> = {},
) {
  return requestTokens(app, {
    grant_type: 'authorization_code',
    client_id: clientId,
    code,
    code_verifier: VERIFIER,
    redirect_uri: REDIRECT_URI,
    ...changes,
  });
}

export function refresh(app: INestApplication<App>, clientId: string, refreshToken: string) {
  return requestTokens(app, {
    grant_type: 'refresh_token',
    client_id: clientId,
    refresh_token: refreshToken,
  });
}

/** Everything at once: a client that has signed in, with its tokens. */
export async function signIn(
  app: INestApplication<App>,
  web: Web,
  choice: Partial<ApproveConnectionDto> = {},
) {
  const clientId = await register(app);
  const response = await redeem(app, clientId, await approve(web, clientId, choice)).expect(200);
  const { access_token: accessToken, refresh_token: refreshToken } =
    response.body as TokenResponseDto;

  return { clientId, accessToken, refreshToken };
}
