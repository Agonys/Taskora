import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { AppModule } from '../app.module.js';
import { DATABASE, type Database } from '../database/database.module.js';

let folder: string;
let app: INestApplication<App>;

beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), 'taskora-health-'));
  const config = { databasePath: join(folder, 'taskora.db'), host: '127.0.0.1', port: 0 };
  const testModule = await Test.createTestingModule({
    imports: [AppModule.register(config)],
  }).compile();

  app = testModule.createNestApplication();
  app.useLogger(false);
  await app.init();
});

afterEach(async () => {
  await app.close();
  rmSync(folder, { recursive: true, force: true });
});

describe('GET /health', () => {
  it('answers ok while the database can be queried', async () => {
    await request(app.getHttpServer()).get('/health').expect(200, { status: 'ok' });
  });

  it('fails when the database is gone', async () => {
    app.get<Database>(DATABASE).$client.close();

    await request(app.getHttpServer()).get('/health').expect(500);
  });
});
