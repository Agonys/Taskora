import request from 'supertest';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { startTestApp, type TestApp } from '../testApp.js';

let test: TestApp;

beforeEach(async () => {
  test = await startTestApp();
});

afterEach(async () => {
  await test.close();
});

const call = (method: 'get' | 'post' | 'options', path: string, host: string, origin?: string) => {
  const pending = request(test.app.getHttpServer())[method](path).set('Host', host);

  return origin === undefined ? pending : pending.set('Origin', origin);
};

describe('requests from other origins', () => {
  // `/mcp` and `/` stand for whatever is served outside the API.
  it.each(['/health', '/api/health', '/api/projects', '/mcp', '/'])(
    'are refused on %s',
    async (path) => {
      for (const method of ['get', 'post', 'options'] as const) {
        await call(method, path, 'localhost:3000', 'https://evil.example').expect(403);
      }
    },
  );

  it.each([
    ['another port', 'http://localhost:8080'],
    ['another local name', 'http://127.0.0.1:3000'],
    ['an opaque origin', 'null'],
  ])('include %s', async (_case, origin) => {
    await call('get', '/api/health', 'localhost:3000', origin).expect(403);
  });

  it('include a foreign domain that resolves to this machine', async () => {
    await call('get', '/api/health', 'evil.example:3000', 'http://evil.example:3000').expect(403);
    await call('get', '/api/health', 'evil.example:3000').expect(403);
  });
});

describe('local requests', () => {
  it.each([
    ['without an origin, as agents send', 'localhost:3000', undefined],
    ['from the served page', '127.0.0.1:3000', 'http://127.0.0.1:3000'],
    ['through a dev proxy that keeps the host', 'localhost:5173', 'http://localhost:5173'],
    ['over IPv6', '[::1]:3000', 'http://[::1]:3000'],
  ])('are answered %s', async (_case, host, origin) => {
    await call('get', '/api/health', host, origin).expect(200);
  });
});
