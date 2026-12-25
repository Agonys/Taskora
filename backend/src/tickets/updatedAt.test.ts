import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AttachmentsService } from '../attachments/attachments.service.js';
import { CommentsService } from '../comments/comments.service.js';
import { ProjectsService } from '../projects/projects.service.js';
import { RelationsService } from '../relations/relations.service.js';
import { startTestApp, type TestApp } from '../testApp.js';
import { TicketsService } from './tickets.service.js';

const CREATED = '2025-03-01T10:00:00.000Z';
const UPDATED = '2025-03-05T10:00:00.000Z';
const EARLIER = '2025-03-02T10:00:00.000Z';
const LATER = '2025-03-09T10:00:00.000Z';

let test: TestApp;
let tickets: TicketsService;
let comments: CommentsService;
let relations: RelationsService;
let attachments: AttachmentsService;

const file = { fileName: 'log.txt', data: Buffer.from('hello') };

beforeEach(async () => {
  test = await startTestApp({ allowImport: true });
  tickets = test.app.get(TicketsService);
  comments = test.app.get(CommentsService);
  relations = test.app.get(RelationsService);
  attachments = test.app.get(AttachmentsService);
  test.app.get(ProjectsService).create(test.user, { name: 'Billing', keyPrefix: 'BIL' });
  for (const title of ['one', 'two']) {
    tickets.importTicket(test.orchestrator, {
      project: 'BIL',
      title,
      createdAt: CREATED,
      updatedAt: UPDATED,
    });
  }
});

afterEach(async () => {
  await test.close();
});

const updatedAt = (key: string) => tickets.get(test.user, key).updatedAt;

/** Runs the change and expects these tickets to have been updated while it ran. */
async function expectNow(change: () => unknown, keys = ['BIL-1']) {
  const start = new Date().toISOString();
  await change();

  for (const key of keys) expect(updatedAt(key) >= start).toBe(true);
}

const link = (remove = false) => {
  relations.link(test.user, { from: 'BIL-1', to: 'BIL-2', type: 'blocks', remove });
};

describe('updatedAt', () => {
  it('moves with a comment', async () => {
    await expectNow(() => comments.add(test.worker, 'BIL-1', { body: 'x' }));

    expect(updatedAt('BIL-2')).toBe(UPDATED);
  });

  it('moves on both tickets when a link is added or removed', async () => {
    await expectNow(link, ['BIL-1', 'BIL-2']);

    // So that the removal can't pass on the time of the adding.
    await new Promise((resolve) => setTimeout(resolve, 5));
    await expectNow(() => {
      link(true);
    }, ['BIL-1', 'BIL-2']);
  });

  it('moves when an attachment is added or deleted', async () => {
    let id = 0;
    await expectNow(async () => {
      id = (await attachments.add(test.worker, 'BIL-1', file)).id;
    });

    await new Promise((resolve) => setTimeout(resolve, 5));
    await expectNow(() => {
      attachments.remove(test.user, 'BIL-1', id);
    });
  });

  it('moves forward to the date of an imported comment or file, never back', async () => {
    const importComment = (createdAt: string) =>
      comments.importComment(test.orchestrator, 'BIL-1', { body: 'Old', createdAt });
    const importFile = (createdAt: string) =>
      attachments.add(test.orchestrator, 'BIL-2', { ...file, createdAt });

    importComment(EARLIER);
    await importFile(EARLIER);
    expect([updatedAt('BIL-1'), updatedAt('BIL-2')]).toEqual([UPDATED, UPDATED]);

    importComment(LATER);
    await importFile(LATER);
    expect([updatedAt('BIL-1'), updatedAt('BIL-2')]).toEqual([LATER, LATER]);
  });
});
