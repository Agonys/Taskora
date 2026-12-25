import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '../testApp.js';
import { ProjectsService } from './projects.service.js';

let test: TestApp;
let service: ProjectsService;

beforeEach(async () => {
  test = await startTestApp();
  service = test.app.get(ProjectsService);
});

afterEach(async () => {
  await test.close();
});

const billing = { name: 'Billing', keyPrefix: 'BIL' };

describe('ProjectsService', () => {
  it('creates a project with an upper-case prefix', () => {
    const created = service.create(test.orchestrator, { ...billing, keyPrefix: 'bil' });

    expect(created).toEqual({ key: 'BIL', name: 'Billing', archived: false });
    expect(service.list(test.worker)).toEqual([created]);
  });

  it('keeps the prefix unique', () => {
    service.create(test.user, billing);

    expect(() => service.create(test.user, { name: 'Other', keyPrefix: 'bil' })).toThrow('taken');
  });

  it.each(['', '1AB', 'A-B', 'ABCDEFGHIJK'])('refuses the prefix "%s"', (keyPrefix) => {
    expect(() => service.create(test.user, { name: 'x', keyPrefix })).toThrow('key prefix');
  });

  it('renames and archives, never changing the prefix', () => {
    service.create(test.user, billing);
    const input = { name: 'Invoices', archived: true, keyPrefix: 'INV' };

    expect(service.update(test.orchestrator, 'BIL', input)).toEqual({
      key: 'BIL',
      name: 'Invoices',
      archived: true,
    });
    expect(service.list(test.user).map((project) => project.key)).toEqual(['BIL']);
  });

  it('refuses changes from a worker', () => {
    service.create(test.user, billing);

    expect(() => service.create(test.worker, { name: 'x', keyPrefix: 'X' })).toThrow('Workers');
    expect(() => service.update(test.worker, 'BIL', { archived: true })).toThrow('Workers');
  });

  it("hides another user's projects", () => {
    service.create(test.user, billing);
    const stranger = { ...test.user, userId: 999 };

    expect(service.list(stranger)).toEqual([]);
    expect(() => service.update(stranger, 'BIL', { name: 'Mine' })).toThrow('no project');
  });
});
