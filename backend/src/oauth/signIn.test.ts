import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DATABASE, type Database } from '../database/database.module.js';
import { answer, connect, json, refusal } from '../mcp/testClient.js';
import { ProjectsService } from '../projects/projects.service.js';
import { ALL_PROJECTS, logInToApp, startTestApp, type TestApp } from '../testApp.js';
import { TicketsService } from '../tickets/tickets.service.js';
import { TokensService } from '../tokens/tokens.service.js';
import {
  ACCESS_LIFETIME_MS,
  CONNECTION_LIFETIME_MS,
  OAuthTokensService,
  REFRESH_GRACE_MS,
} from './oauthTokens.service.js';
import type { ConnectionRequestDto, TokenResponseDto } from './oauth.dto.js';
import {
  approve,
  authorizationQuery,
  HOST,
  redeem,
  REDIRECT_URI,
  refresh,
  register,
  signIn,
  type Web,
} from './testSignIn.js';

const ONLY_BILLING = { allProjects: false, projects: ['BIL'] };

let test: TestApp;
let web: Web;

beforeEach(async () => {
  test = await startTestApp();
  await test.app.listen(0, '127.0.0.1');
  web = await logInToApp(test.app);
  const projects = test.app.get(ProjectsService);
  projects.create(test.user, { name: 'Billing', keyPrefix: 'BIL' });
  projects.create(test.user, { name: 'Hidden', keyPrefix: 'SEC' });
  for (const project of ['BIL', 'SEC']) {
    test.app.get(TicketsService).create(test.user, { project, title: 'First' });
  }
});

afterEach(async () => {
  vi.useRealTimers();
  await test.close();
});

const http = () => request(test.app.getHttpServer());
const authenticate = (accessToken: string) =>
  test.app.get(OAuthTokensService).authenticate(accessToken);
const connections = () =>
  test.app
    .get(TokensService)
    .list(test.user)
    .filter(({ kind }) => kind === 'connection');
const describeRequest = (query: string) =>
  web.get('/api/connections/request').set('Host', HOST).query({ request: query });

async function connectWith(accessToken: string) {
  return connect(new URL('/mcp', await test.app.getUrl()), accessToken);
}

describe('finding out how to sign in', () => {
  it('leads from the refusal of the MCP endpoint to the page that asks the user', async () => {
    const refused = await http().post('/mcp').set('Host', HOST).expect(401);
    const metadataUrl = /resource_metadata="(.+?)"/.exec(
      refused.get('WWW-Authenticate') ?? '',
    )?.[1];
    expect(metadataUrl).toBe(`http://${HOST}/.well-known/oauth-protected-resource/mcp`);

    const resource = await http()
      .get(new URL(metadataUrl ?? '').pathname)
      .set('Host', HOST);
    expect(resource.body).toMatchObject({
      resource: `http://${HOST}/mcp`,
      authorization_servers: [`http://${HOST}`],
    });

    const server = await http().get('/.well-known/oauth-authorization-server').set('Host', HOST);
    expect(server.body).toMatchObject({
      issuer: `http://${HOST}`,
      authorization_endpoint: `http://${HOST}/connect`,
      code_challenge_methods_supported: ['S256'],
      client_id_metadata_document_supported: true,
    });
  });
});

describe('asking the user', () => {
  it('shows who asks and where the answer goes, and can refuse', async () => {
    const query = authorizationQuery(await register(test.app));

    const response = await describeRequest(query).expect(200);
    const body = response.body as ConnectionRequestDto;

    expect(body).toMatchObject({
      clientName: 'Claude Code (taskora-bil)',
      clientHost: null,
      redirectHost: 'localhost:53473',
    });
    const refusal = new URL(body.refusalUrl);
    expect(Object.fromEntries(refusal.searchParams)).toEqual({
      error: 'access_denied',
      state: 'some state',
      iss: `http://${HOST}`,
    });
  });

  it.each([
    ['an unknown client', { client_id: 'client_unknown' }],
    ['another address', { redirect_uri: 'http://localhost:53473/other' }],
    ['an address on another site', { redirect_uri: 'https://evil.example/callback' }],
    ['a host that only looks local', { redirect_uri: 'http://localhost:1@evil.example/callback' }],
    ['no PKCE', { code_challenge: undefined }],
    ['plain PKCE', { code_challenge_method: 'plain' }],
    ['another response type', { response_type: 'token' }],
    ['another server', { resource: 'https://other.example/mcp' }],
  ])('refuses %s, when shown and when approved', async (_case, changes) => {
    const query = authorizationQuery(await register(test.app), changes);

    await describeRequest(query).expect(400);
    await web
      .post('/api/connections')
      .set('Host', HOST)
      .send({ request: query, name: 'x', role: 'worker', projectAccess: ALL_PROJECTS })
      .expect(400);

    expect(connections()).toEqual([]);
  });

  it('refuses a parameter given twice', async () => {
    const query = authorizationQuery(await register(test.app));

    await describeRequest(`${query}&redirect_uri=https://evil.example`).expect(400);
  });

  it('accepts another port on this computer, which the client picks anew each time', async () => {
    const query = authorizationQuery(await register(test.app), {
      redirect_uri: 'http://localhost:1234/callback',
    });

    await describeRequest(query).expect(200);
  });

  it('needs a choice of projects and a role', async () => {
    const body = {
      request: authorizationQuery(await register(test.app)),
      name: 'x',
      role: 'worker',
      projectAccess: { allProjects: false, projects: [] },
    };
    const send = (changes: object) =>
      web
        .post('/api/connections')
        .set('Host', HOST)
        .send({ ...body, ...changes });

    await send({}).expect(400);
    await send({ projectAccess: ALL_PROJECTS, role: 'user' }).expect(400);
    expect(connections()).toEqual([]);
  });

  it('is open to the web page only, never to an agent or another site', async () => {
    const orchestrator = test.app
      .get(TokensService)
      .create(test.user, { name: 'x', role: 'orchestrator', projectAccess: ALL_PROJECTS });
    const signedIn = await signIn(test.app, web, { role: 'orchestrator' });
    const before = connections();
    const body = {
      request: authorizationQuery(await register(test.app)),
      name: 'x',
      role: 'orchestrator',
      projectAccess: ALL_PROJECTS,
    };

    for (const secret of ['', orchestrator.secret, signedIn.accessToken]) {
      await http()
        .post('/api/connections')
        .set('Host', HOST)
        .set('Authorization', `Bearer ${secret}`)
        .send(body)
        .expect(401);
    }
    for (const origin of ['http://evil.example', 'http://127.0.0.1:9999', 'null']) {
      await web
        .post('/api/connections')
        .set('Host', HOST)
        .set('Origin', origin)
        .send(body)
        .expect(403);
    }
    expect(connections()).toEqual(before);
  });
});

describe('the code', () => {
  it('works only for the client, address and secret it was made for', async () => {
    const clientId = await register(test.app);
    const wrong: Record<string, string>[] = [
      { client_id: await register(test.app) },
      { redirect_uri: 'http://localhost:1/callback' },
      { code_verifier: 'w'.repeat(43) },
    ];

    for (const changes of wrong) {
      const code = await approve(web, clientId);
      const refused = await redeem(test.app, clientId, code, changes).expect(400);
      expect(refused.body).toMatchObject({ error: 'invalid_grant' });
    }
  });

  it('works once, and a second use ends the connection', async () => {
    const clientId = await register(test.app);
    const code = await approve(web, clientId);
    const first = await redeem(test.app, clientId, code).expect(200);
    const { access_token: accessToken } = first.body as TokenResponseDto;
    expect(authenticate(accessToken)).not.toBeNull();

    await redeem(test.app, clientId, code).expect(400);

    expect(authenticate(accessToken)).toBeNull();
  });

  it('expires', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const clientId = await register(test.app);
    const code = await approve(web, clientId);

    vi.advanceTimersByTime(5 * 60_000);

    await redeem(test.app, clientId, code).expect(400);
  });

  it('gives no tokens for another server, or for an unknown kind of request', async () => {
    const clientId = await register(test.app);
    const code = await approve(web, clientId);

    const other = await redeem(test.app, clientId, code, {
      resource: 'https://other.example/mcp',
    }).expect(400);
    const unknown = await redeem(test.app, clientId, code, { grant_type: 'password' }).expect(400);

    expect(other.body).toMatchObject({ error: 'invalid_target' });
    expect(unknown.body).toMatchObject({ error: 'invalid_request' });
  });
});

describe('a signed-in agent', () => {
  it('has the role, name and projects the user chose', async () => {
    const { accessToken } = await signIn(test.app, web, {
      name: 'Billing worker',
      projectAccess: ONLY_BILLING,
    });
    const client = await connectWith(accessToken);

    expect(await json(client, 'list_projects')).toEqual([{ key: 'BIL', name: 'Billing' }]);
    expect(await refusal(client, 'get_ticket', { key: 'SEC-1' })).toContain('no ticket SEC-1');
    await refusal(client, 'update_ticket', { key: 'BIL-1', status: 'Done' });
    await answer(client, 'add_comment', { key: 'BIL-1', body: 'Hello' });
    expect(await answer(client, 'get_ticket', { key: 'BIL-1', comments: true })).toContain(
      'Billing worker',
    );
    await client.close();
  });

  it('follows a change of access and a revocation without signing in again', async () => {
    const { accessToken, clientId, refreshToken } = await signIn(test.app, web, {
      projectAccess: ONLY_BILLING,
    });
    const client = await connectWith(accessToken);
    const id = connections()[0]?.id ?? 0;

    await web.put(`/api/tokens/${id}/project-access`).send(ALL_PROJECTS).expect(200);
    await answer(client, 'get_ticket', { key: 'SEC-1' });

    await web.delete(`/api/tokens/${id}`).expect(204);
    await expect(client.callTool({ name: 'list_projects' })).rejects.toThrow();
    await refresh(test.app, clientId, refreshToken).expect(400);
    await client.close();
  });

  it('uses its access token for MCP only', async () => {
    const { accessToken } = await signIn(test.app, web, { role: 'orchestrator' });

    for (const path of ['/api/tickets/BIL-1/attachments', '/api/projects', '/api/tokens']) {
      await http().get(path).set('Authorization', `Bearer ${accessToken}`).expect(401);
    }
  });

  it('moves files with a temporary token that outlasts its access token', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { accessToken } = await signIn(test.app, web);
    const client = await connectWith(accessToken);
    vi.advanceTimersByTime(ACCESS_LIFETIME_MS - 60_000);
    const commands = await answer(client, 'attachment_commands', { key: 'BIL-1' });
    await client.close();
    const upload = () =>
      http()
        .post('/api/tickets/BIL-1/attachments')
        .set('Authorization', /Bearer tfl_[\w-]+/.exec(commands)?.[0] ?? '')
        .attach('file', Buffer.from('x'), 'x.txt');

    vi.advanceTimersByTime(2 * 60_000);
    expect(authenticate(accessToken)).toBeNull();
    const added = await upload().expect(201);
    expect(added.body).toMatchObject({ author: { role: 'worker', name: 'Claude Code' } });

    await web.delete(`/api/tokens/${connections()[0]?.id ?? 0}`).expect(204);
    await upload().expect(401);
  });
});

describe('refreshing', () => {
  it('replaces an expired access token and keeps the connection', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { accessToken, clientId, refreshToken } = await signIn(test.app, web);
    vi.advanceTimersByTime(ACCESS_LIFETIME_MS);
    expect(authenticate(accessToken)).toBeNull();

    const response = await refresh(test.app, clientId, refreshToken).expect(200);

    const next = response.body as TokenResponseDto;
    expect(next.refresh_token).not.toBe(refreshToken);
    expect(authenticate(next.access_token)?.tokenId).toBe(connections()[0]?.id);
    expect(connections()).toHaveLength(1);
  });

  it('works twice at almost the same time, but ends the connection when done later', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { clientId, refreshToken } = await signIn(test.app, web);
    await refresh(test.app, clientId, refreshToken).expect(200);
    const second = await refresh(test.app, clientId, refreshToken).expect(200);

    vi.advanceTimersByTime(REFRESH_GRACE_MS);
    await refresh(test.app, clientId, refreshToken).expect(400);

    expect(authenticate((second.body as TokenResponseDto).access_token)).toBeNull();
    expect(connections()[0]?.revokedAt).not.toBeNull();
  });

  it('is refused to another client and after a long time without use', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { clientId, refreshToken } = await signIn(test.app, web);

    await refresh(test.app, await register(test.app), refreshToken).expect(400);
    vi.advanceTimersByTime(CONNECTION_LIFETIME_MS);

    await refresh(test.app, clientId, refreshToken).expect(400);
  });
});

describe('signing out', () => {
  it('ends the connection, but only for the client that has it', async () => {
    const { accessToken, clientId, refreshToken } = await signIn(test.app, web);
    const revoke = (client_id: string) =>
      http().post('/oauth/revoke').type('form').send({ client_id, token: refreshToken });

    await revoke('client_other').expect(200);
    expect(authenticate(accessToken)).not.toBeNull();

    await revoke(clientId).expect(200);
    expect(authenticate(accessToken)).toBeNull();
  });
});

describe('storage', () => {
  it('holds no usable token', async () => {
    const { accessToken, refreshToken } = await signIn(test.app, web);
    const { $client: client } = test.app.get<Database>(DATABASE);

    const stored = JSON.stringify([
      client.prepare('select * from oauth_tokens').all(),
      client.prepare('select * from tokens').all(),
    ]);

    expect(stored).not.toContain(accessToken);
    expect(stored).not.toContain(refreshToken);
  });
});

describe('registering', () => {
  it.each(['http://evil.example/cb', 'javascript:alert(1)', 'cursor://cb', `${REDIRECT_URI}#x`])(
    'refuses the address %s',
    async (uri) => {
      const refused = await http()
        .post('/oauth/register')
        .send({ client_name: 'x', redirect_uris: [uri] })
        .expect(400);

      expect(refused.body).toMatchObject({ error: 'invalid_redirect_uri' });
    },
  );
});
