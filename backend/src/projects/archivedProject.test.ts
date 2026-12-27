import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AttachmentsService } from '../attachments/attachments.service.js';
import { CommentsService } from '../comments/comments.service.js';
import { RelationsService } from '../relations/relations.service.js';
import { logInToApp, startTestApp, type TestApp } from '../testApp.js';
import { TicketsService } from '../tickets/tickets.service.js';
import { ProjectsService } from './projects.service.js';

const CREATED = '2025-03-01T10:00:00.000Z';
const REFUSAL = 'The project OLD is archived';

let test: TestApp;
let projects: ProjectsService;
let tickets: TicketsService;
let comments: CommentsService;
let relations: RelationsService;
let attachments: AttachmentsService;
let attachmentId: number;

const file = { fileName: 'log.txt', data: Buffer.from('hello') };

// OLD-1 has a comment, a file and links to OLD-2 and NEW-1; OLD-2 is in the trash.
beforeEach(async () => {
  test = await startTestApp({ allowImport: true });
  projects = test.app.get(ProjectsService);
  tickets = test.app.get(TicketsService);
  comments = test.app.get(CommentsService);
  relations = test.app.get(RelationsService);
  attachments = test.app.get(AttachmentsService);
  for (const keyPrefix of ['OLD', 'NEW']) {
    projects.create(test.user, { name: keyPrefix, keyPrefix });
  }
  for (const project of ['OLD', 'OLD', 'NEW', 'NEW']) {
    tickets.create(test.user, { project, title: 'Ticket' });
  }
  comments.add(test.user, 'OLD-1', { body: 'Before' });
  attachmentId = (await attachments.add(test.user, 'OLD-1', file)).id;
  relations.link(test.user, { from: 'OLD-1', to: 'OLD-2', type: 'related' });
  relations.link(test.user, { from: 'NEW-1', to: 'OLD-1', type: 'blocks' });
  tickets.trash(test.user, 'OLD-2');
  projects.update(test.user, 'OLD', { archived: true });
});

afterEach(async () => {
  await test.close();
});

const link = (from: string, to: string, remove = false, type: 'related' | 'blocks' = 'related') => {
  relations.link(test.orchestrator, { from, to, type, remove });
};

describe('an archived project', () => {
  it.each([
    ['a new ticket', () => tickets.create(test.user, { project: 'old', title: 'New' })],
    [
      'an imported ticket',
      () =>
        tickets.importTicket(test.orchestrator, {
          project: 'OLD',
          title: 'Old',
          createdAt: CREATED,
          number: 9,
        }),
    ],
    ['an edit', () => tickets.update(test.user, 'OLD-1', { title: 'New', version: 1 })],
    ['a status change', () => tickets.update(test.orchestrator, 'old-1', { status: 'Done' })],
    ['trashing', () => tickets.trash(test.user, 'OLD-1')],
    ['restoring', () => tickets.restore(test.user, 'OLD-2')],
    ['a comment', () => comments.add(test.worker, 'OLD-1', { body: 'x' })],
    [
      'an imported comment',
      () => comments.importComment(test.orchestrator, 'OLD-1', { body: 'x', createdAt: CREATED }),
    ],
    [
      'a link from it',
      () => {
        link('OLD-1', 'NEW-2');
      },
    ],
    [
      'a link to it',
      () => {
        link('NEW-2', 'OLD-1');
      },
    ],
    [
      'removing a link within it',
      () => {
        link('OLD-1', 'OLD-2', true);
      },
    ],
    [
      'removing a link to it',
      () => {
        link('NEW-1', 'OLD-1', true, 'blocks');
      },
    ],
  ] as const)('refuses %s', (_case, change) => {
    const read = () => ({
      tickets: tickets.search({ projectIds: projects.listRecords(test.user).map(({ id }) => id) }),
      comments: comments.listForTicket(tickets.findRecord(test.user, 'OLD-1').id),
      links: relations.listForTicket(test.user, tickets.findRecord(test.user, 'OLD-1').id),
    });
    const before = read();

    expect(change).toThrow(REFUSAL);
    expect(read()).toEqual(before);
  });

  it('refuses added and deleted attachments', async () => {
    await expect(attachments.add(test.worker, 'OLD-1', file)).rejects.toThrow(REFUSAL);
    expect(() => {
      attachments.remove(test.user, 'OLD-1', attachmentId);
    }).toThrow(REFUSAL);
    expect(attachments.list(test.user, 'OLD-1')).toHaveLength(1);
  });

  it('can still be read, also over HTTP, and refuses changes there', async () => {
    const agent = await logInToApp(test.app);

    await agent.get('/api/tickets/OLD-1').expect(200);
    await agent.get(`/api/tickets/OLD-1/attachments/${attachmentId}`).expect(200);
    const refusal = await agent.patch('/api/tickets/OLD-1').send({ status: 'Done' }).expect(409);
    expect(refusal.body).toMatchObject({ message: expect.stringContaining(REFUSAL) as string });
  });

  it('takes changes again once unarchived', () => {
    projects.update(test.user, 'OLD', { archived: false });

    expect(tickets.create(test.user, { project: 'OLD', title: 'New' }).key).toBe('OLD-3');
    expect(tickets.restore(test.user, 'OLD-2').deletedAt).toBeNull();
  });
});
