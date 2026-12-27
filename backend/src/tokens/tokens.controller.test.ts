import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ALL_PROJECTS, logInToApp, startTestApp, type TestApp } from '../testApp.js';
import { createdTokenSchema, tokenSchema } from './tokens.api.dto.js';
import { TokensService } from './tokens.service.js';

let test: TestApp;
let web: Awaited<ReturnType<typeof logInToApp>>;

beforeEach(async () => {
  test = await startTestApp();
  web = await logInToApp(test.app);
});

afterEach(async () => {
  await test.close();
});

const create = async () => {
  const response = await web
    .post('/api/tokens')
    .send({ name: 'Claude', role: 'worker', projectAccess: ALL_PROJECTS })
    .expect(201);

  return createdTokenSchema.parse(response.body);
};

const list = async () => tokenSchema.array().parse((await web.get('/api/tokens').expect(200)).body);

describe('/api/tokens', () => {
  it('shows the secret when creating and never again', async () => {
    const { secret, id } = await create();

    expect(test.app.get(TokensService).authenticate(secret)?.tokenId).toBe(id);
    // The strict schema refuses a listed secret.
    expect((await list()).map((token) => token.id)).toContain(id);
  });

  it('revokes a token once', async () => {
    const { secret, id } = await create();

    await web.delete(`/api/tokens/${id}`).expect(204);

    expect(test.app.get(TokensService).authenticate(secret)).toBeNull();
    expect((await list()).find((token) => token.id === id)?.revokedAt).not.toBeNull();
    await web.delete(`/api/tokens/${id}`).expect(404);
  });

  it('refuses an unknown role and an id that is no number', async () => {
    await web
      .post('/api/tokens')
      .send({ name: 'x', role: 'user', projectAccess: ALL_PROJECTS })
      .expect(400);
    await web.delete('/api/tokens/abc').expect(400);
  });
});
