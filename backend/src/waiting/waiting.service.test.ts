import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CommentsService } from '../comments/comments.service.js';
import { ProjectsService } from '../projects/projects.service.js';
import { startTestApp, type TestApp } from '../testApp.js';
import { TicketsService } from '../tickets/tickets.service.js';
import { WaitingService } from './waiting.service.js';

let test: TestApp;
let service: WaitingService;

beforeEach(async () => {
  test = await startTestApp();
  service = test.app.get(WaitingService);
  test.app.get(ProjectsService).create(test.user, { name: 'Billing', keyPrefix: 'BIL' });
});

afterEach(async () => {
  await test.close();
});

describe('WaitingService', () => {
  it('lists tickets to review and tickets with an open question, but not trashed ones', () => {
    const tickets = test.app.get(TicketsService);
    const comments = test.app.get(CommentsService);
    for (const title of ['review', 'question', 'quiet', 'trashed']) {
      tickets.create(test.user, { project: 'BIL', title });
    }
    tickets.update(test.user, 'BIL-1', { status: 'To Review' });
    comments.add(test.worker, 'BIL-2', { body: 'Which one?', needsUser: true });
    comments.add(test.worker, 'BIL-4', { body: 'Still there?', needsUser: true });
    tickets.trash(test.user, 'BIL-4');

    const waiting = service
      .list(test.user)
      .map(({ title, question }) => [title, question?.body ?? null]);

    expect(waiting).toHaveLength(2);
    expect(waiting).toEqual(
      expect.arrayContaining([
        ['review', null],
        ['question', 'Which one?'],
      ]),
    );
    expect(service.list({ ...test.user, userId: 999 })).toEqual([]);
  });

  it('leaves out the tickets of an archived project until it is unarchived', () => {
    const projects = test.app.get(ProjectsService);
    const tickets = test.app.get(TicketsService);
    const comments = test.app.get(CommentsService);
    projects.create(test.user, { name: 'Old', keyPrefix: 'OLD' });
    tickets.create(test.user, { project: 'BIL', title: 'active', status: 'To Review' });
    tickets.create(test.user, { project: 'OLD', title: 'review', status: 'To Review' });
    tickets.create(test.user, { project: 'OLD', title: 'question' });
    comments.add(test.worker, 'OLD-2', { body: 'Which one?', needsUser: true });
    const waitingKeys = () =>
      service
        .list(test.user)
        .map((ticket) => ticket.key)
        .sort();

    projects.update(test.user, 'OLD', { archived: true });
    expect(waitingKeys()).toEqual(['BIL-1']);

    projects.update(test.user, 'OLD', { archived: false });
    expect(waitingKeys()).toEqual(['BIL-1', 'OLD-1', 'OLD-2']);
  });

  it('is not one of the tools of a worker', () => {
    expect(() => service.list(test.worker)).toThrow('Workers');
  });
});
