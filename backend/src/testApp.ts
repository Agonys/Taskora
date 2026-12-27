import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from './app.module.js';
import type { Actor, TokenRole } from './common/actor.js';
import type { Config } from './common/config.js';
import { openDatabase } from './database/database.js';
import { migrateDatabase } from './database/migrate.js';
import { TokensService } from './tokens/tokens.service.js';
import { UsersService } from './users/users.service.js';

export const TEST_PASSWORD = 'test password';

export const ALL_PROJECTS = { allProjects: true, projects: [] };

export interface TestApp {
  app: INestApplication<App>;
  config: Config;
  user: Actor;
  orchestrator: Actor;
  worker: Actor;
  close: () => Promise<void>;
}

export type NewInstall = Pick<TestApp, 'app' | 'config' | 'close'>;

/** The whole app on its own migrated database file, with no user yet. */
export async function startNewInstall({ allowImport = false } = {}): Promise<NewInstall> {
  const folder = mkdtempSync(join(tmpdir(), 'taskora-test-'));
  const config: Config = {
    databasePath: join(folder, 'taskora.db'),
    host: '127.0.0.1',
    port: 0,
    webRoot: join(folder, 'web'),
    allowImport,
    defaultUserName: 'admin',
  };
  const database = openDatabase(config.databasePath);
  migrateDatabase(database);
  database.$client.close();

  const app = await startApp(config);

  return {
    app,
    config,
    close: async () => {
      await app.close();
      rmSync(folder, { recursive: true, force: true });
    },
  };
}

/** A set up app, with one actor per role. */
export async function startTestApp({ allowImport = false } = {}): Promise<TestApp> {
  const { app, config, close } = await startNewInstall({ allowImport });
  const user = await app.get(UsersService).setUp({ password: TEST_PASSWORD });

  const createActor = (role: TokenRole): Actor => {
    const tokens = app.get(TokensService);
    const actor = tokens.authenticate(
      tokens.create(user, { name: role, role, projectAccess: ALL_PROJECTS }).secret,
    );
    if (!actor) throw new Error(`The ${role} token doesn't work.`);

    return actor;
  };

  return {
    app,
    config,
    user,
    orchestrator: createActor('orchestrator'),
    worker: createActor('worker'),
    close,
  };
}

/** An HTTP client with its own logged-in session, as the web page has. */
export async function logInToApp(app: INestApplication<App>, password = TEST_PASSWORD) {
  const agent = request.agent(app.getHttpServer());
  await agent.post('/api/auth/login').send({ name: 'admin', password }).expect(200);

  return agent;
}

export async function startApp(config: Config): Promise<INestApplication<App>> {
  const testModule = await Test.createTestingModule({
    imports: [AppModule.register(config)],
  }).compile();
  const app = testModule.createNestApplication<INestApplication<App>>();
  app.useLogger(false);
  await app.init();

  return app;
}
