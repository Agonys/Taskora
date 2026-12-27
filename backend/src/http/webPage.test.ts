import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '../testApp.js';

let test: TestApp;

beforeEach(async () => {
  test = await startTestApp();
});

afterEach(async () => {
  await test.close();
});

const load = (path: string) =>
  request(test.app.getHttpServer()).get(path).set('Accept', 'text/html,*/*');

// The folder is read on each request, so a build made after the start is served too.
function build(): void {
  mkdirSync(join(test.config.webRoot, '_app'), { recursive: true });
  writeFileSync(join(test.config.webRoot, 'index.html'), '<title>Taskora</title>');
  writeFileSync(join(test.config.webRoot, '_app/start.js'), 'export {};');
}

describe('the web page', () => {
  it.each(['/', '/tickets/BIL-1', '/settings/tokens'])(
    'answers a page load of %s',
    async (path) => {
      build();

      const response = await load(path).expect(200);

      expect(response.text).toBe('<title>Taskora</title>');
    },
  );

  it('refuses to be shown inside another page', async () => {
    build();

    await load('/connect')
      .expect('X-Frame-Options', 'DENY')
      .expect('Content-Security-Policy', "frame-ancestors 'none'");
  });

  it('serves its files', async () => {
    build();

    await load('/_app/start.js')
      .expect('Content-Type', /javascript/)
      .expect(200);
  });

  it('leaves a missing file missing', async () => {
    build();

    await request(test.app.getHttpServer()).get('/_app/gone.js').expect(404);
  });

  it('never answers for the server', async () => {
    build();

    await load('/api/unknown').expect(404);
    // The MCP endpoint's own refusal: it wants a token.
    await load('/mcp').expect(401);
    await load('/oauth/token').expect(404);
    await load('/.well-known/openid-configuration').expect(404);
    await load('/health').expect(200, { status: 'ok' });
  });

  it('is left out while there is no build', async () => {
    await load('/').expect(404);
    await load('/api/health').expect(200);
  });
});
