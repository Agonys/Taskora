import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DATABASE, type Database } from '../database/database.module.js';
import {
  type NewInstall,
  startApp,
  startNewInstall,
  startTestApp,
  TEST_PASSWORD,
  type TestApp,
} from '../testApp.js';
import { users } from './users.schema.js';
import { UsersService } from './users.service.js';

let test: TestApp;
let service: UsersService;

beforeEach(async () => {
  test = await startTestApp();
  service = test.app.get(UsersService);
});

afterEach(async () => {
  await test.close();
});

const readUsers = () => test.app.get<Database>(DATABASE).select().from(users).all();

describe('default user', () => {
  it('keeps its name and password over restarts', async () => {
    const second = await startApp({ ...test.config, defaultUserName: 'other' });

    expect(readUsers().map((user) => user.name)).toEqual(['admin']);
    expect(await service.logIn({ name: 'admin', password: TEST_PASSWORD })).not.toBeNull();
    await second.close();
  });

  it('has its password stored as a salted scrypt hash', () => {
    const [user] = readUsers();

    expect(user?.passwordHash).toMatch(/^scrypt\$/);
    expect(user?.passwordHash).not.toContain(TEST_PASSWORD);
  });
});

describe('setUp', () => {
  let install: NewInstall;
  let fresh: UsersService;

  beforeEach(async () => {
    install = await startNewInstall();
    fresh = install.app.get(UsersService);
  });

  afterEach(async () => {
    await install.close();
  });

  it('is needed on a new install', async () => {
    expect(fresh.getSetupState()).toEqual({ needed: true, userName: 'admin' });
    expect(await fresh.logIn({ name: 'admin', password: '' })).toBeNull();
  });

  it('creates the default user with the chosen password', async () => {
    const actor = await fresh.setUp({ password: 'chosen' });

    expect(await fresh.logIn({ name: 'admin', password: 'chosen' })).toEqual(actor);
    expect(fresh.getSetupState().needed).toBe(false);
  });

  it('refuses an empty password', async () => {
    await expect(fresh.setUp({ password: '' })).rejects.toThrow('Give a password');
    expect(fresh.getSetupState().needed).toBe(true);
  });

  it('lets only one of two simultaneous calls through', async () => {
    const results = await Promise.allSettled([
      fresh.setUp({ password: 'first' }),
      fresh.setUp({ password: 'second' }),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
    const logIns = await Promise.all(
      ['first', 'second'].map((password) => fresh.logIn({ name: 'admin', password })),
    );
    expect(logIns.filter((actor) => actor !== null)).toHaveLength(1);
  });

  it('is refused once a password exists, keeping that password', async () => {
    await expect(service.setUp({ password: 'other' })).rejects.toThrow('already set');

    expect(await service.logIn({ name: 'admin', password: TEST_PASSWORD })).not.toBeNull();
    expect(await service.logIn({ name: 'admin', password: 'other' })).toBeNull();
  });
});

describe('logIn', () => {
  it('refuses a wrong password and an unknown name', async () => {
    expect(await service.logIn({ name: 'admin', password: 'wrong' })).toBeNull();
    expect(await service.logIn({ name: 'nobody', password: TEST_PASSWORD })).toBeNull();
  });

  it('finds the logged-in user again', () => {
    expect(service.findActor(test.user.userId)).toEqual(test.user);
    expect(service.findActor(999)).toBeNull();
  });
});

describe('resetPassword', () => {
  it('replaces the password without the old one', async () => {
    await service.resetPassword('new password');

    expect(await service.logIn({ name: 'admin', password: TEST_PASSWORD })).toBeNull();
    expect(await service.logIn({ name: 'admin', password: 'new password' })).not.toBeNull();
  });

  it('refuses an empty password', async () => {
    await expect(service.resetPassword('')).rejects.toThrow('new password');
    expect(await service.logIn({ name: 'admin', password: TEST_PASSWORD })).not.toBeNull();
  });

  it('refuses while there is no user', async () => {
    const install = await startNewInstall();

    await expect(install.app.get(UsersService).resetPassword('x')).rejects.toThrow('no user yet');
    expect(install.app.get(UsersService).getSetupState().needed).toBe(true);
    await install.close();
  });
});

describe('changePassword', () => {
  const change = { currentPassword: TEST_PASSWORD, newPassword: 'new password' };

  it('replaces the password', async () => {
    await service.changePassword(test.user, change);

    expect(await service.logIn({ name: 'admin', password: TEST_PASSWORD })).toBeNull();
    expect(await service.logIn({ name: 'admin', password: 'new password' })).not.toBeNull();
  });

  it('needs the current password and a new one', async () => {
    await expect(
      service.changePassword(test.user, { ...change, currentPassword: 'wrong' }),
    ).rejects.toThrow('current password');
    await expect(service.changePassword(test.user, { ...change, newPassword: '' })).rejects.toThrow(
      'new password',
    );
  });

  it('is left to the user', async () => {
    for (const actor of [test.orchestrator, test.worker]) {
      await expect(service.changePassword(actor, change)).rejects.toThrow('web page');
    }
  });
});
