import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DATABASE, type Database } from '../database/database.module.js';
import { startApp, startTestApp, TEST_PASSWORD, type TestApp } from '../testApp.js';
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
  it('is created once, keeping its password on later starts', async () => {
    const config = { ...test.config, defaultUser: { name: 'other', password: 'other' } };
    const second = await startApp(config);

    expect(readUsers().map((user) => user.name)).toEqual(['admin']);
    expect(await service.logIn({ name: 'admin', password: TEST_PASSWORD })).not.toBeNull();
    await second.close();
  });

  it('is not needed in the configuration once it exists', async () => {
    const config = { ...test.config, defaultUser: { name: 'admin', password: undefined } };

    const second = await startApp(config);
    await second.close();
  });

  it('refuses to start without a password while there is no user', async () => {
    const database = test.app.get<Database>(DATABASE);
    database.$client.exec('delete from tokens; delete from users;');
    const config = { ...test.config, defaultUser: { name: 'admin', password: undefined } };

    await expect(startApp(config)).rejects.toThrow('DEFAULT_USER_PASSWORD');
  });

  it('has its password stored as a salted scrypt hash', () => {
    const [user] = readUsers();

    expect(user?.passwordHash).toMatch(/^scrypt\$/);
    expect(user?.passwordHash).not.toContain(TEST_PASSWORD);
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
