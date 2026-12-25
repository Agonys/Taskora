import request from 'supertest';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { DATABASE, type Database } from '../database/database.module.js';
import { startTestApp, type TestApp } from '../testApp.js';

let test: TestApp;

beforeEach(async () => {
  test = await startTestApp();
});

afterEach(async () => {
  await test.close();
});

describe('GET /health', () => {
  it('answers ok while the database can be queried', async () => {
    await request(test.app.getHttpServer()).get('/health').expect(200, { status: 'ok' });
  });

  it('fails when the database is gone', async () => {
    test.app.get<Database>(DATABASE).$client.close();

    await request(test.app.getHttpServer()).get('/health').expect(500);
  });
});
