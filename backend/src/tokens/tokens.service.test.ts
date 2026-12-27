import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DATABASE, type Database } from '../database/database.module.js';
import { ALL_PROJECTS, startTestApp, type TestApp } from '../testApp.js';
import { tokens } from './tokens.schema.js';
import { TokensService } from './tokens.service.js';

let test: TestApp;
let service: TokensService;

beforeEach(async () => {
  test = await startTestApp();
  service = test.app.get(TokensService);
});

afterEach(async () => {
  await test.close();
});

describe('TokensService', () => {
  it('gives the token its role, owner and name', () => {
    const { secret, id } = service.create(test.user, {
      name: 'Claude',
      role: 'worker',
      projectAccess: ALL_PROJECTS,
    });

    expect(service.authenticate(secret)).toEqual({
      userId: test.user.userId,
      tokenId: id,
      role: 'worker',
      name: 'Claude',
      projectAccess: 'all',
    });
  });

  it('stores only a hash and never lists the secret', () => {
    const { secret } = service.create(test.user, {
      name: 'Claude',
      role: 'worker',
      projectAccess: ALL_PROJECTS,
    });
    const stored = test.app.get<Database>(DATABASE).select().from(tokens).all();

    expect(JSON.stringify(stored)).not.toContain(secret);
    expect(JSON.stringify(service.list(test.user))).not.toContain('secret');
  });

  it('stops accepting a revoked token, which stays listed', () => {
    const { secret, id } = service.create(test.user, {
      name: 'Claude',
      role: 'worker',
      projectAccess: ALL_PROJECTS,
    });

    service.revoke(test.user, id);

    expect(service.authenticate(secret)).toBeNull();
    expect(service.list(test.user).find((token) => token.id === id)?.revokedAt).not.toBeNull();
    expect(() => {
      service.revoke(test.user, id);
    }).toThrow('no active token');
  });

  it('refuses an unknown token and role', () => {
    expect(service.authenticate('tsk_unknown')).toBeNull();
    expect(() =>
      service.create(test.user, {
        name: 'x',
        role: 'admin' as 'worker',
        projectAccess: ALL_PROJECTS,
      }),
    ).toThrow('role');
  });

  it("does not let another user revoke someone's token", () => {
    const { id } = service.create(test.user, {
      name: 'Claude',
      role: 'worker',
      projectAccess: ALL_PROJECTS,
    });

    expect(() => {
      service.revoke({ ...test.user, userId: 999 }, id);
    }).toThrow('no active token');
  });

  it('is managed only by the user, not by agents', () => {
    for (const actor of [test.orchestrator, test.worker]) {
      expect(() =>
        service.create(actor, { name: 'x', role: 'orchestrator', projectAccess: ALL_PROJECTS }),
      ).toThrow('web page');
      expect(() => service.list(actor)).toThrow('web page');
      expect(() => {
        service.revoke(actor, 1);
      }).toThrow('web page');
    }
  });
});
