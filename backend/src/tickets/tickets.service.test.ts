import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ActivityService } from '../activity/activity.service.js';
import { ProjectsService } from '../projects/projects.service.js';
import { startTestApp, type TestApp } from '../testApp.js';
import { TicketsService } from './tickets.service.js';

let test: TestApp;
let service: TicketsService;

beforeEach(async () => {
  test = await startTestApp();
  service = test.app.get(TicketsService);
  test.app.get(ProjectsService).create(test.user, { name: 'Billing', keyPrefix: 'BIL' });
});

afterEach(async () => {
  vi.useRealTimers();
  await test.close();
});

const create = (title = 'Fix totals') =>
  service.create(test.orchestrator, { project: 'BIL', title });

const readHistory = (key: string) =>
  test.app.get(ActivityService).listForTicket(service.findRecord(test.user, key).id);

/** Sets the clock that timestamps come from. */
function setTime(time: string): void {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(time);
}

describe('keys', () => {
  it('count up per project', () => {
    test.app.get(ProjectsService).create(test.user, { name: 'Web', keyPrefix: 'WEB' });

    expect([create().key, create().key]).toEqual(['BIL-1', 'BIL-2']);
    expect(service.create(test.user, { project: 'web', title: 'x' }).key).toBe('WEB-1');
  });

  it('are not reused after a delete', () => {
    service.trash(test.user, create().key);

    expect(create().key).toBe('BIL-2');
  });

  it('are not used up by a refused create', () => {
    expect(() => service.create(test.user, { project: 'BIL', title: ' ' })).toThrow('title');

    expect(create().key).toBe('BIL-1');
  });
});

describe('create', () => {
  it('fills in the defaults and tidies the fields', () => {
    const ticket = service.create(test.user, {
      project: 'BIL',
      title: '  Fix totals ',
      labels: ['b', ' a', 'b', ''],
      branch: ' ',
    });

    expect(ticket).toMatchObject({
      title: 'Fix totals',
      description: '',
      status: 'Backlog',
      priority: 'none',
      labels: ['a', 'b'],
      branch: null,
      version: 1,
      startedAt: null,
      completedAt: null,
      deletedAt: null,
    });
  });

  it.each([
    [{ status: 'Doing' as 'Done' }, 'status'],
    [{ priority: 'huge' as 'high' }, 'priority'],
    [{ dueDate: '2026-02-30' }, 'due date'],
    [{ dueDate: 'tomorrow' }, 'due date'],
  ])('refuses %o', (fields, message) => {
    expect(() => service.create(test.user, { project: 'BIL', title: 'x', ...fields })).toThrow(
      message,
    );
  });
});

describe('timestamps', () => {
  const move = (status: 'Todo' | 'In Progress' | 'Ready to Deploy' | 'Done') =>
    service.update(test.orchestrator, 'BIL-1', { status });

  it('follow the status', () => {
    setTime('2026-01-01T10:00:00.000Z');
    create();
    setTime('2026-01-02T10:00:00.000Z');
    expect(move('In Progress').startedAt).toBe('2026-01-02T10:00:00.000Z');

    setTime('2026-01-03T10:00:00.000Z');
    expect(move('Done').completedAt).toBe('2026-01-03T10:00:00.000Z');

    setTime('2026-01-04T10:00:00.000Z');
    const reopened = move('Todo');
    expect(reopened.completedAt).toBeNull();

    setTime('2026-01-05T10:00:00.000Z');
    expect(move('In Progress')).toMatchObject({
      createdAt: '2026-01-01T10:00:00.000Z',
      startedAt: '2026-01-02T10:00:00.000Z',
      updatedAt: '2026-01-05T10:00:00.000Z',
    });
  });

  it('leave completedAt empty until Done, also when a done ticket goes back', () => {
    setTime('2026-01-01T10:00:00.000Z');
    create();

    expect(move('Ready to Deploy').completedAt).toBeNull();
    expect(move('Done').completedAt).toBe('2026-01-01T10:00:00.000Z');
    expect(move('Ready to Deploy').completedAt).toBeNull();
  });

  it('are set for a ticket created as done', () => {
    setTime('2026-01-01T10:00:00.000Z');

    const ticket = service.create(test.user, { project: 'BIL', title: 'x', status: 'Done' });

    expect(ticket.completedAt).toBe('2026-01-01T10:00:00.000Z');
  });
});

describe('version', () => {
  it.each([{ title: 'New' }, { description: 'New' }])('is needed to change %o', (change) => {
    create();

    expect(() => service.update(test.user, 'BIL-1', change)).toThrow('version');
    expect(service.update(test.user, 'BIL-1', { ...change, version: 1 }).version).toBe(2);
  });

  it('stops a stale writer from erasing text, without saving its other fields', () => {
    create();
    service.update(test.user, 'BIL-1', { description: 'Mine', version: 1 });

    expect(() =>
      service.update(test.orchestrator, 'BIL-1', {
        description: 'Theirs',
        status: 'Done',
        version: 1,
      }),
    ).toThrow('version');
    expect(service.get(test.user, 'BIL-1')).toMatchObject({
      description: 'Mine',
      status: 'Backlog',
    });
  });

  it('is neither needed nor raised for other fields or unchanged text', () => {
    create('Same');

    const ticket = service.update(test.user, 'BIL-1', { status: 'Todo', title: 'Same' });

    expect(ticket.version).toBe(1);
  });
});

describe('history', () => {
  it('records each change and who made it', () => {
    create();
    service.update(test.user, 'BIL-1', { status: 'Todo', labels: ['ui'] });

    expect(readHistory('BIL-1')).toMatchObject([
      { field: 'created', newValue: 'BIL-1', author: { role: 'orchestrator' } },
      { field: 'status', oldValue: 'Backlog', newValue: 'Todo', author: { role: 'user' } },
      { field: 'labels', oldValue: '', newValue: 'ui' },
    ]);
  });

  it.each([
    [['a', 'b'], ['a, b'], 'a, b', '"a, b"'],
    [['a, b', 'c'], ['a', 'b, c'], '"a, b", c', 'a, "b, c"'],
    [['a', 'b'], ['"a', 'b"'], 'a, b', '"\\"a", "b\\""'],
  ])('tells labels %o and %o apart', (before, after, oldValue, newValue) => {
    create();
    service.update(test.user, 'BIL-1', { labels: before });

    expect(service.update(test.user, 'BIL-1', { labels: after }).labels).toEqual(after);
    expect(readHistory('BIL-1').at(-1)).toMatchObject({ field: 'labels', oldValue, newValue });
  });

  it('records nothing when nothing changes', () => {
    const { updatedAt } = create();

    expect(service.update(test.user, 'BIL-1', { status: 'Backlog' }).updatedAt).toBe(updatedAt);
    expect(readHistory('BIL-1')).toHaveLength(1);
  });
});

describe('trash', () => {
  it('can be restored from', () => {
    create();

    expect(service.trash(test.orchestrator, 'BIL-1').deletedAt).not.toBeNull();
    expect(service.restore(test.orchestrator, 'bil-1').deletedAt).toBeNull();
    expect(readHistory('BIL-1').map((entry) => entry.field)).toEqual([
      'created',
      'deletedAt',
      'deletedAt',
    ]);
  });

  it('refuses changes until then', () => {
    create();
    service.trash(test.user, 'BIL-1');

    expect(() => service.update(test.user, 'BIL-1', { status: 'Done' })).toThrow('Restore');
    expect(() => service.trash(test.user, 'BIL-1')).toThrow('Restore');
  });

  it('refuses to restore a ticket that is not in it', () => {
    create();

    expect(() => service.restore(test.user, 'BIL-1')).toThrow("isn't in the trash");
  });
});

describe('rights', () => {
  it('refuses every change from a worker', () => {
    create();

    expect(() => service.create(test.worker, { project: 'BIL', title: 'x' })).toThrow('Workers');
    expect(() => service.update(test.worker, 'BIL-1', { status: 'Done' })).toThrow('Workers');
    expect(() => service.trash(test.worker, 'BIL-1')).toThrow('Workers');
    expect(() => service.restore(test.worker, 'BIL-1')).toThrow('Workers');
    expect(service.get(test.worker, 'BIL-1').status).toBe('Backlog');
  });

  it("hides another user's tickets", () => {
    create();

    expect(() => service.get({ ...test.user, userId: 999 }, 'BIL-1')).toThrow('no ticket');
  });
});
