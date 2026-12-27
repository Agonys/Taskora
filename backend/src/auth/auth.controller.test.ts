import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DATABASE, type Database } from '../database/database.module.js';
import { createOpenApiDocument } from '../openapi.js';
import {
  ALL_PROJECTS,
  logInToApp,
  type NewInstall,
  startNewInstall,
  startTestApp,
  TEST_PASSWORD,
  type TestApp,
} from '../testApp.js';
import { TokensService } from '../tokens/tokens.service.js';
import { sessions } from './auth.schema.js';
import { AuthService } from './auth.service.js';

let test: TestApp;

beforeEach(async () => {
  test = await startTestApp();
});

afterEach(async () => {
  vi.useRealTimers();
  await test.close();
});

const server = () => test.app.getHttpServer();
const logIn = (password = TEST_PASSWORD) =>
  request(server()).post('/api/auth/login').send({ name: 'admin', password });
const readCookie = async () => (await logIn().expect(200)).get('Set-Cookie')?.[0] ?? '';

describe('logging in', () => {
  it('keeps the session in a cookie that scripts and other sites get nothing from', async () => {
    const response = await logIn().expect(200);

    expect(response.body).toEqual({ id: test.user.userId, name: 'admin' });
    const [cookie] = response.get('Set-Cookie') ?? [];
    expect(cookie).toMatch(/^taskora_session=[\w-]{43};/);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Path=/api');
  });

  it('stores only a hash of the session', async () => {
    const cookie = await readCookie();
    const secret = cookie.slice(cookie.indexOf('=') + 1, cookie.indexOf(';'));

    const stored = test.app.get<Database>(DATABASE).select().from(sessions).all();

    expect(stored).toHaveLength(1);
    expect(JSON.stringify(stored)).not.toContain(secret);
  });

  it('refuses a wrong password without a cookie', async () => {
    const response = await logIn('wrong').expect(401);

    expect(response.get('Set-Cookie')).toBeUndefined();
    expect(response.body).toMatchObject({ message: 'The name or password is wrong.' });
  });

  it('refuses a body with the wrong types', async () => {
    await request(server()).post('/api/auth/login').send({ name: 'admin' }).expect(400);
  });
});

describe('the first visit', () => {
  let install: NewInstall;

  beforeEach(async () => {
    install = await startNewInstall();
  });

  afterEach(async () => {
    await install.close();
  });

  const visit = () => request.agent(install.app.getHttpServer());
  const setUp = (password: string) => visit().post('/api/auth/setup').send({ password });

  it('sets the password and logs in', async () => {
    const web = visit();
    await web.get('/api/auth/setup').expect(200, { needed: true, userName: 'admin' });

    await web.post('/api/auth/setup').send({ password: 'chosen' }).expect(200);

    await web.get('/api/auth/me').expect(200);
    await web.get('/api/auth/setup').expect(200, { needed: false, userName: 'admin' });
    await visit().post('/api/auth/login').send({ name: 'admin', password: 'chosen' }).expect(200);
  });

  it('works only once', async () => {
    await setUp('chosen').expect(200);

    const response = await setUp('other').expect(409);

    expect(response.get('Set-Cookie')).toBeUndefined();
  });

  it('logs in only one of two simultaneous requests', async () => {
    const responses = await Promise.all([setUp('first'), setUp('second')]);

    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    expect(responses.filter((response) => response.get('Set-Cookie'))).toHaveLength(1);
  });

  it('refuses an empty or missing password', async () => {
    await setUp('').expect(400);
    await visit().post('/api/auth/setup').send({}).expect(400);
  });

  it('refuses another website', async () => {
    await setUp('chosen').set('Origin', 'https://example.com').expect(403);

    await visit().get('/api/auth/setup').expect(200, { needed: true, userName: 'admin' });
  });

  it('gives agents no access before it', async () => {
    await visit().get('/api/tickets/BIL-1/attachments').auth('any', { type: 'bearer' }).expect(401);
    await visit().post('/mcp').auth('any', { type: 'bearer' }).send({}).expect(401);
  });
});

describe('the session', () => {
  it('is needed for every route except login and health', async () => {
    const { paths } = createOpenApiDocument(test.app);
    const open = [
      'get /api/auth/setup',
      'post /api/auth/setup',
      'post /api/auth/login',
      'get /api/health',
    ];
    const methods = ['get', 'post', 'put', 'patch', 'delete'] as const;
    const routes = Object.entries(paths).flatMap(([path, operations]) =>
      methods.filter((method) => method in operations).map((method) => ({ method, path })),
    );
    expect(routes.length).toBeGreaterThan(15);

    for (const { method, path } of routes) {
      if (open.includes(`${method} ${path}`)) continue;

      const response = await request(server())[method](path.replace(/\{\w+\}/g, '1'));
      expect(response.status, `${method} ${path}`).toBe(401);
    }
    await request(server()).get('/api/health').expect(200);
  });

  it('is not replaced by an agent token', async () => {
    const tokens = test.app.get(TokensService);
    const { secret } = tokens.create(test.user, {
      name: 'Claude',
      role: 'orchestrator',
      projectAccess: ALL_PROJECTS,
    });

    await request(server())
      .get('/api/projects')
      .set('Authorization', `Bearer ${secret}`)
      .expect(401);
  });

  it.each(['orchestrator', 'worker'] as const)(
    'is needed to create a project, which a %s token cannot',
    async (role) => {
      const { secret } = test.app
        .get(TokensService)
        .create(test.user, { name: 'Claude', role, projectAccess: ALL_PROJECTS });

      await request(server())
        .post('/api/projects')
        .set('Authorization', `Bearer ${secret}`)
        .send({ name: 'Billing', keyPrefix: 'BIL' })
        .expect(401);

      const web = await logInToApp(test.app);
      await web.get('/api/projects').expect(200, []);
    },
  );

  it('is refused when unknown', async () => {
    await request(server()).get('/api/auth/me').set('Cookie', 'taskora_session=x').expect(401);
  });

  it('expires', async () => {
    const cookie = await readCookie();
    await request(server()).get('/api/auth/me').set('Cookie', cookie).expect(200);

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 31 * 24 * 60 * 60 * 1000);

    await request(server()).get('/api/auth/me').set('Cookie', cookie).expect(401);
  });

  it('ends on the server at logout, not only in the browser', async () => {
    const cookie = await readCookie();

    const response = await request(server())
      .post('/api/auth/logout')
      .set('Cookie', cookie)
      .expect(204);

    expect(response.get('Set-Cookie')?.[0]).toMatch(/^taskora_session=;/);
    await request(server()).get('/api/auth/me').set('Cookie', cookie).expect(401);
  });
});

describe('using the session', () => {
  const DAY_MS = 24 * 60 * 60 * 1000;
  const readMe = (cookie: string) => request(server()).get('/api/auth/me').set('Cookie', cookie);
  const readExpiry = () =>
    test.app.get<Database>(DATABASE).select().from(sessions).get()?.expiresAt;
  const passTime = (milliseconds: number) => vi.setSystemTime(Date.now() + milliseconds);

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
  });

  it('extends the stored session and the cookie', async () => {
    const cookie = await readCookie();
    passTime(DAY_MS);

    const response = await readMe(cookie).expect(200);

    const [renewed] = response.get('Set-Cookie') ?? [];
    expect(renewed?.split(';')[0]).toBe(cookie.split(';')[0]);
    expect(renewed).toContain(`Max-Age=${30 * 24 * 60 * 60};`);
    expect(renewed).toContain('HttpOnly');
    expect(renewed).toContain('SameSite=Strict');
    expect(renewed).toContain('Path=/api');
    expect(readExpiry()).toBe(new Date(Date.now() + 30 * DAY_MS).toISOString());
  });

  it('keeps someone logged in past the first 30 days', async () => {
    const cookie = await readCookie();

    passTime(29 * DAY_MS);
    await readMe(cookie).expect(200);
    passTime(29 * DAY_MS);

    await readMe(cookie).expect(200);
  });

  it('writes nothing again until a day has passed', async () => {
    const cookie = await readCookie();
    const expiry = readExpiry();
    passTime(DAY_MS - 1);

    const response = await readMe(cookie).expect(200);

    expect(response.get('Set-Cookie')).toBeUndefined();
    expect(readExpiry()).toBe(expiry);
  });

  it('does not revive an expired session', async () => {
    const cookie = await readCookie();
    const expiry = readExpiry();
    passTime(30 * DAY_MS);

    const response = await readMe(cookie).expect(401);

    expect(response.get('Set-Cookie')).toBeUndefined();
    expect(readExpiry()).toBe(expiry);
  });

  it('does not revive a logged-out session', async () => {
    const cookie = await readCookie();
    await request(server()).post('/api/auth/logout').set('Cookie', cookie).expect(204);
    passTime(DAY_MS);

    const response = await readMe(cookie).expect(401);

    expect(response.get('Set-Cookie')).toBeUndefined();
    expect(readExpiry()).toBeUndefined();
  });

  it('clears the cookie at a logout that also renews it', async () => {
    const cookie = await readCookie();
    passTime(DAY_MS);

    const response = await request(server())
      .post('/api/auth/logout')
      .set('Cookie', cookie)
      .expect(204);

    // The browser keeps the last one.
    expect(response.get('Set-Cookie')?.at(-1)).toMatch(/^taskora_session=;/);
  });
});

describe('a password reset', () => {
  it('ends every web session and keeps the agent tokens', async () => {
    const web = await logInToApp(test.app);
    const tokens = test.app.get(TokensService);
    const { secret } = tokens.create(test.user, {
      name: 'Claude',
      role: 'worker',
      projectAccess: ALL_PROJECTS,
    });

    await test.app.get(AuthService).resetPassword('new password');

    await web.get('/api/auth/me').expect(401);
    await logIn('new password').expect(200);
    expect(tokens.authenticate(secret)).not.toBeNull();
  });
});

describe('PUT /api/auth/password', () => {
  const change = { currentPassword: TEST_PASSWORD, newPassword: 'new password' };

  it('replaces the password and ends the other sessions', async () => {
    const here = await logInToApp(test.app);
    const elsewhere = await logInToApp(test.app);

    await here.put('/api/auth/password').send(change).expect(204);

    await here.get('/api/auth/me').expect(200);
    await elsewhere.get('/api/auth/me').expect(401);
    await logIn().expect(401);
    await logIn('new password').expect(200);
  });

  it('keeps everything when the current password is wrong', async () => {
    const here = await logInToApp(test.app);
    const elsewhere = await logInToApp(test.app);

    await here
      .put('/api/auth/password')
      .send({ ...change, currentPassword: 'wrong' })
      .expect(400, { statusCode: 400, message: 'The current password is wrong.' });

    await elsewhere.get('/api/auth/me').expect(200);
  });
});
