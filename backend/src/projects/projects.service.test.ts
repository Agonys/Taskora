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
const noLook = { color: null, icon: null, iconImage: null };

describe('ProjectsService', () => {
  it('creates a project with an upper-case prefix', () => {
    const created = service.create(test.user, { ...billing, keyPrefix: 'bil' });

    expect(created).toEqual({ key: 'BIL', name: 'Billing', archived: false, ...noLook });
    expect(service.list(test.worker)).toEqual([created]);
  });

  it('creates for the user only, not for an agent', () => {
    for (const agent of [test.orchestrator, test.worker]) {
      expect(() => service.create(agent, billing)).toThrow('Only the user');
    }
    expect(service.list(test.user)).toEqual([]);
  });

  it('sets the color on creation, refusing one too dark to see', () => {
    expect(service.create(test.user, { ...billing, color: 'red' }).color).toBe('red');
    const dark = { name: 'Web', keyPrefix: 'WEB', color: '#000080' };

    expect(() => service.create(test.user, dark)).toThrow('too dark');
    expect(service.list(test.user)).toHaveLength(1);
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
      ...noLook,
    });
    expect(service.list(test.user).map((project) => project.key)).toEqual(['BIL']);
  });

  it('sets a color and an icon, keeps the one left out and clears with null', () => {
    service.create(test.user, billing);

    service.update(test.user, 'BIL', { color: 'red', icon: 'bug' });
    expect(service.update(test.user, 'BIL', { name: 'Invoices' })).toMatchObject({
      color: 'red',
      icon: 'bug',
    });
    service.update(test.orchestrator, 'BIL', { color: null });

    expect(service.list(test.user)).toMatchObject([{ color: null, icon: 'bug' }]);
  });

  it.each([
    { color: 'blue' },
    { color: '#fff' },
    { color: 'red; x' },
    { icon: 'cat' },
    { icon: 'lucide:' },
    { icon: 'lucide:../bug' },
    { icon: `lucide:${'a'.repeat(60)}` },
  ])('refuses the unknown %o', (input) => {
    service.create(test.user, billing);

    expect(() => service.update(test.user, 'BIL', input)).toThrow(/Use |Give /);
  });

  it.each([{ color: 'red' }, { icon: null }] as const)(
    'refuses %o on an archived project',
    (input) => {
      service.create(test.user, billing);
      service.update(test.user, 'BIL', { archived: true });

      expect(() => service.update(test.user, 'BIL', input)).toThrow('archived');
      expect(service.list(test.user)).toMatchObject([noLook]);
    },
  );

  it.each([{ name: 'Invoices' }, { name: 'Invoices', archived: false }])(
    'refuses the rename %o of an archived project',
    (input) => {
      service.create(test.user, billing);
      service.update(test.user, 'BIL', { archived: true });

      expect(() => service.update(test.orchestrator, 'BIL', input)).toThrow(
        "The project BIL is archived, so its name can't be changed. Unarchive it first.",
      );
      expect(service.list(test.user)).toMatchObject([{ name: 'Billing', archived: true }]);
    },
  );

  it('unarchives an archived project, which can then be renamed', () => {
    service.create(test.user, billing);
    service.update(test.user, 'BIL', { archived: true });

    service.update(test.user, 'BIL', { archived: false });

    expect(service.update(test.user, 'BIL', { name: 'Invoices' })).toMatchObject({
      name: 'Invoices',
      archived: false,
    });
  });

  it('takes a color of its own and a Lucide icon', () => {
    service.create(test.user, billing);

    const updated = service.update(test.user, 'BIL', { color: '#FF8800', icon: 'lucide:anchor' });

    expect(updated).toMatchObject({ color: '#ff8800', icon: 'lucide:anchor' });
  });

  // On #18181b and #15262f these are below 3:1.
  it.each(['#000000', '#0000ff', '#5a5a5a'])('refuses the color %s as too dark', (color) => {
    service.create(test.user, billing);

    expect(() => service.update(test.user, 'BIL', { color })).toThrow('too dark');
  });

  it('refuses the image as icon before one is uploaded', () => {
    service.create(test.user, billing);

    expect(() => service.update(test.user, 'BIL', { icon: 'image' })).toThrow('Upload');
  });

  it('refuses changes from a worker', () => {
    service.create(test.user, billing);

    expect(() => service.update(test.worker, 'BIL', { archived: true })).toThrow('Workers');
  });

  it("hides another user's projects", () => {
    service.create(test.user, billing);
    const stranger = { ...test.user, userId: 999 };

    expect(service.list(stranger)).toEqual([]);
    expect(() => service.update(stranger, 'BIL', { name: 'Mine' })).toThrow('no project');
  });
});
