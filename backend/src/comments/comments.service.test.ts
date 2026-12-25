import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Actor } from '../common/actor.js';
import { ProjectsService } from '../projects/projects.service.js';
import { startTestApp, type TestApp } from '../testApp.js';
import { TicketsService } from '../tickets/tickets.service.js';
import { CommentsService } from './comments.service.js';

let test: TestApp;
let service: CommentsService;

beforeEach(async () => {
  test = await startTestApp();
  service = test.app.get(CommentsService);
  test.app.get(ProjectsService).create(test.user, { name: 'Billing', keyPrefix: 'BIL' });
  test.app.get(TicketsService).create(test.user, { project: 'BIL', title: 'Fix totals' });
});

afterEach(async () => {
  await test.close();
});

const ask = (body = 'Which one?') => service.add(test.worker, 'BIL-1', { body, needsUser: true });
const reply = (actor: Actor, resolves = false) =>
  service.add(actor, 'BIL-1', { body: 'This one.', resolves });
const openQuestions = () => [...service.findOpenQuestions().values()].map(({ body }) => body);

describe('add', () => {
  it('keeps the author', () => {
    expect(ask().author).toEqual({ role: 'worker', name: 'worker' });
  });

  it('refuses an empty body and a trashed ticket', () => {
    expect(() => service.add(test.user, 'BIL-1', { body: ' ' })).toThrow('body');
    test.app.get(TicketsService).trash(test.user, 'BIL-1');

    expect(() => service.add(test.user, 'BIL-1', { body: 'x' })).toThrow('Restore');
  });

  it('does not let a worker resolve', () => {
    ask();

    expect(() => reply(test.worker, true)).toThrow('resolve');
    expect(openQuestions()).toEqual(['Which one?']);
  });
});

describe('open questions', () => {
  it('are closed by a later comment from the user', () => {
    ask();
    reply(test.user);

    expect(openQuestions()).toEqual([]);
  });

  it('are closed by the orchestrator only with resolves', () => {
    ask();
    reply(test.orchestrator);
    expect(openQuestions()).toEqual(['Which one?']);

    reply(test.orchestrator, true);
    expect(openQuestions()).toEqual([]);
  });

  it('stay open after comments from workers', () => {
    ask();
    reply(test.worker);

    expect(openQuestions()).toEqual(['Which one?']);
  });

  it('are not closed by an earlier answer', () => {
    reply(test.user);
    ask();

    expect(openQuestions()).toEqual(['Which one?']);
  });

  it('can be followed by a new one in the closing comment', () => {
    ask();
    service.add(test.orchestrator, 'BIL-1', { body: 'Ship?', resolves: true, needsUser: true });

    expect(openQuestions()).toEqual(['Ship?']);
  });

  it('are closed only on their own ticket', () => {
    test.app.get(TicketsService).create(test.user, { project: 'BIL', title: 'Other' });
    ask();
    service.add(test.user, 'BIL-2', { body: 'Elsewhere' });

    expect(openQuestions()).toEqual(['Which one?']);
  });
});
