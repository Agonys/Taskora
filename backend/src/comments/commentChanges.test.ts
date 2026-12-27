import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ActivityService } from '../activity/activity.service.js';
import type { Actor, TokenRole } from '../common/actor.js';
import { ProjectsService } from '../projects/projects.service.js';
import { ALL_PROJECTS, startTestApp, type TestApp } from '../testApp.js';
import { TicketsService } from '../tickets/tickets.service.js';
import { TicketViewsService } from '../ticket-views/ticket-views.service.js';
import { TokensService } from '../tokens/tokens.service.js';
import { CommentsService } from './comments.service.js';

let test: TestApp;
let service: CommentsService;
let tickets: TicketsService;

beforeEach(async () => {
  test = await startTestApp();
  service = test.app.get(CommentsService);
  tickets = test.app.get(TicketsService);
  test.app.get(ProjectsService).create(test.user, { name: 'Billing', keyPrefix: 'BIL' });
  tickets.create(test.user, { project: 'BIL', title: 'Fix totals' });
});

afterEach(async () => {
  vi.useRealTimers();
  await test.close();
});

const add = (actor: Actor, body = 'Old text', needsUser = false) =>
  service.add(actor, 'BIL-1', { body, needsUser });
const ticketId = () => tickets.findRecord(test.user, 'BIL-1').id;
const bodies = () => service.listForTicket(ticketId()).map(({ body }) => body);
const openQuestions = () => [...service.findOpenQuestions().values()].map(({ body }) => body);
const history = () =>
  test.app
    .get(ActivityService)
    .listForTicket(ticketId())
    .filter(({ field }) => field === 'comment');

/** Another agent's token, which may share its name with an earlier one. */
function createAgent(role: TokenRole, name: string): Actor {
  const tokens = test.app.get(TokensService);
  const actor = tokens.authenticate(
    tokens.create(test.user, { name, role, projectAccess: ALL_PROJECTS }).secret,
  );
  if (!actor) throw new Error('The token does not work.');

  return actor;
}

const changes = [
  ['edit', (actor: Actor, id: number) => service.edit(actor, 'BIL-1', id, 'New text')],
  [
    'delete',
    (actor: Actor, id: number) => {
      service.delete(actor, 'BIL-1', id);
    },
  ],
] as const;

describe.each(changes)('%s', (_name, change) => {
  it.each(['user', 'orchestrator', 'worker'] as const)('is allowed to the %s as author', (role) => {
    const { id } = add(test[role]);

    change(test[role], id);

    expect(bodies()).not.toContain('Old text');
  });

  it.each(['orchestrator', 'worker'] as const)("is allowed to the user on the %s's", (role) => {
    const { id } = add(test[role]);

    change(test.user, id);

    expect(bodies()).not.toContain('Old text');
  });

  it.each([
    ['orchestrator', 'user'],
    ['orchestrator', 'worker'],
    ['worker', 'user'],
    ['worker', 'orchestrator'],
  ] as const)("is refused to the %s on the %s's", (actor, author) => {
    const { id } = add(test[author]);

    expect(() => change(test[actor], id)).toThrow("isn't yours");
    expect(bodies()).toEqual(['Old text']);
  });

  it('is refused to another token of the same role and name', () => {
    const { id } = add(test.worker);

    expect(() => change(createAgent('worker', 'worker'), id)).toThrow("isn't yours");
  });

  it('is refused to the importing token when written by someone else', () => {
    const { id } = service.importComment(test.orchestrator, 'BIL-1', {
      body: 'Old text',
      author: 'Sam',
      createdAt: '2025-01-01T00:00:00Z',
    });

    expect(() => change(test.orchestrator, id)).toThrow("isn't yours");
  });

  it("is refused for another ticket's comment, a trashed ticket and an archived project", () => {
    tickets.create(test.user, { project: 'BIL', title: 'Other' });
    const { id } = add(test.user);
    expect(() => {
      service.delete(test.user, 'BIL-2', id);
    }).toThrow('no comment');

    tickets.trash(test.user, 'BIL-1');
    expect(() => change(test.user, id)).toThrow('Restore');

    tickets.restore(test.user, 'BIL-1');
    test.app.get(ProjectsService).update(test.user, 'BIL', { archived: true });
    expect(() => change(test.user, id)).toThrow('archived');
  });
});

describe('an edited comment', () => {
  it('keeps its question open, and the history names no text', () => {
    const { id } = add(test.worker, 'Old text', true);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime('2099-01-01T00:00:00.000Z');

    service.edit(test.worker, 'bil-1', id, ' New text ');

    expect(bodies()).toEqual(['New text']);
    expect(openQuestions()).toEqual(['New text']);
    expect(history()).toMatchObject([{ oldValue: null, newValue: 'edited' }]);
    expect(tickets.get(test.user, 'BIL-1').updatedAt).toBe('2099-01-01T00:00:00.000Z');
  });

  it('cannot be emptied', () => {
    const { id } = add(test.worker);

    expect(() => service.edit(test.worker, 'BIL-1', id, ' ')).toThrow('body');
  });
});

describe('a deleted comment', () => {
  it('shows in no ticket, history or search, but still counts', () => {
    const { id } = add(test.worker, 'Secret text');
    service.edit(test.worker, 'BIL-1', id, 'Other secret');
    add(test.worker, 'Kept');

    service.delete(test.worker, 'BIL-1', id);

    const include = { comments: true, history: true };
    const detail = test.app.get(TicketViewsService).get(test.user, 'BIL-1', include);
    expect(JSON.stringify(detail)).not.toMatch(/secret/i);
    expect(detail.comments).toMatchObject([{ body: 'Kept' }]);
    expect(detail.commentsInTotal).toBe(2);
    expect(history().map(({ newValue }) => newValue)).toEqual(['edited', 'deleted']);
    expect(service.findTicketIdsWithText('secret')).toEqual([]);
  });

  it('cannot be edited or deleted again, even by the user', () => {
    const { id } = add(test.worker);
    service.delete(test.worker, 'BIL-1', id);

    expect(() => service.edit(test.user, 'BIL-1', id, 'Back')).toThrow('no comment');
    expect(() => {
      service.delete(test.user, 'BIL-1', id);
    }).toThrow('no comment');
  });

  it('asks no question', () => {
    const { id } = add(test.worker, 'Which one?', true);

    service.delete(test.worker, 'BIL-1', id);

    expect(openQuestions()).toEqual([]);
  });

  it('no longer answers one', () => {
    add(test.worker, 'Which one?', true);
    const { id } = add(test.user, 'This one.');

    service.delete(test.user, 'BIL-1', id);

    expect(openQuestions()).toEqual(['Which one?']);
  });
});
