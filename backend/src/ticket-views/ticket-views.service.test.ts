import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommentsService } from '../comments/comments.service.js';
import { ProjectsService } from '../projects/projects.service.js';
import { RelationsService } from '../relations/relations.service.js';
import { startTestApp, type TestApp } from '../testApp.js';
import { TicketsService } from '../tickets/tickets.service.js';
import type { ListTicketsDto } from './ticket-views.dto.js';
import { TicketViewsService } from './ticket-views.service.js';

let test: TestApp;
let service: TicketViewsService;
let tickets: TicketsService;

beforeEach(async () => {
  test = await startTestApp();
  service = test.app.get(TicketViewsService);
  tickets = test.app.get(TicketsService);
  test.app.get(ProjectsService).create(test.user, { name: 'Billing', keyPrefix: 'BIL' });
});

afterEach(async () => {
  await test.close();
});

const create = (title: string, fields: object = {}) =>
  tickets.create(test.user, { ...fields, project: 'BIL', title });

const list = (filters: Omit<ListTicketsDto, 'project'> = {}) =>
  service
    .list(test.worker, { project: 'BIL', ...filters })
    .map((ticket) => ticket.title)
    .sort();

describe('list', () => {
  it('filters by status, label, text and trash', () => {
    create('Totals are 100% wrong', { labels: ['ui'] });
    create('Export', { status: 'Todo', description: 'As CSV_file' });
    create('Gone');
    tickets.trash(test.user, 'BIL-3');

    expect(list()).toEqual(['Export', 'Totals are 100% wrong']);
    expect(list({ status: 'Todo' })).toEqual(['Export']);
    expect(list({ label: 'ui' })).toEqual(['Totals are 100% wrong']);
    expect(list({ label: 'u' })).toEqual([]);
    expect(list({ text: 'csv_' })).toEqual(['Export']);
    expect(list({ text: '0%' })).toEqual(['Totals are 100% wrong']);
    expect(list({ text: 'bil-1' })).toEqual(['Totals are 100% wrong']);
    expect(list({ text: '_' })).toEqual(['Export']);
    expect(list({ trash: true })).toEqual(['Gone']);
    expect(() => list({ status: 'Doing' as 'Done' })).toThrow('status');
  });

  it('ignores the case of any letter in the text', () => {
    create('Łódź');
    create('description', { description: 'Zażółć gęślą jaźń' });
    create('comment');
    create('ΟΔΟΣ');
    test.app.get(CommentsService).add(test.worker, 'BIL-3', { body: 'ŚWIĘTO' });

    expect(list({ text: 'łódź' })).toEqual(['Łódź']);
    expect(list({ text: 'ŁÓDŹ' })).toEqual(['Łódź']);
    expect(list({ text: 'ZAŻÓŁĆ' })).toEqual(['description']);
    expect(list({ text: 'święto' })).toEqual(['comment']);
    expect(list({ text: 'Bil-3' })).toEqual(['comment']);
    expect(list({ text: 'οδοσ' })).toEqual(['ΟΔΟΣ']);
    expect(list({ text: 'lodz' })).toEqual([]);
  });

  it('filters by several statuses and by the last change', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime('2026-03-01T10:00:00Z');
    create('old');
    create('done', { status: 'Done' });
    vi.setSystemTime('2026-03-02T10:00:00Z');
    create('new', { status: 'Todo' });

    expect(list({ status: ['Todo', 'Done'] })).toEqual(['done', 'new']);
    expect(list({ changedSince: '2026-03-01T10:00:00Z' })).toEqual(['new']);
    expect(list({ changedSince: '2026-03-01T10:59:59+01:00' })).toEqual(['done', 'new', 'old']);
    expect(() => list({ changedSince: 'yesterday' })).toThrow('changedSince');
    vi.useRealTimers();
  });

  it('filters the waiting tickets', () => {
    create('review', { status: 'To Review' });
    create('question');
    create('quiet');
    test.app.get(CommentsService).add(test.worker, 'BIL-2', { body: '?', needsUser: true });

    expect(list({ waiting: true })).toEqual(['question', 'review']);
    expect(list({ waiting: true, status: 'Backlog' })).toEqual(['question']);
  });

  it('returns 20 rows unless told otherwise, without descriptions', () => {
    for (let number = 1; number <= 21; number += 1) create(`Ticket ${number}`);

    expect(list()).toHaveLength(20);
    expect(list({ limit: 2 })).toHaveLength(2);
    expect(list({ limit: 100 })).toHaveLength(21);
    expect(() => list({ limit: 0 })).toThrow('limit');
    expect(service.list(test.user, { project: 'BIL' })[0]).not.toHaveProperty('description');
  });

  it('only shows the own project', () => {
    expect(() => service.list({ ...test.user, userId: 999 }, { project: 'BIL' })).toThrow(
      'no project',
    );
  });

  it('searches the comments, within the other filters', () => {
    create('one', { status: 'Todo' });
    create('two');
    create('gone');
    const comments = test.app.get(CommentsService);
    comments.add(test.worker, 'BIL-1', { body: 'Rounding fails at 100%' });
    comments.add(test.worker, 'BIL-1', { body: 'Rounding again' });
    comments.add(test.worker, 'BIL-2', { body: 'Rounding in the CSV_file' });
    comments.add(test.worker, 'BIL-3', { body: 'Rounding too' });
    tickets.trash(test.user, 'BIL-3');

    expect(list({ text: 'rounding' })).toEqual(['one', 'two']);
    expect(list({ text: 'rounding', status: 'Todo' })).toEqual(['one']);
    expect(list({ text: 'rounding', trash: true })).toEqual(['gone']);
    expect(list({ text: '0%' })).toEqual(['one']);
    expect(list({ text: '_' })).toEqual(['two']);
    expect(list({ text: 'nowhere' })).toEqual([]);
  });
});

describe('get', () => {
  it('gives a worker the ticket with relations, and the rest when asked', () => {
    create('one');
    create('two');
    test.app.get(RelationsService).link(test.user, { from: 'BIL-1', to: 'BIL-2', type: 'blocks' });
    test.app.get(CommentsService).add(test.worker, 'BIL-1', { body: 'Done.' });

    const plain = service.get(test.worker, 'BIL-1');
    expect(plain).toMatchObject({ key: 'BIL-1', relations: [{ kind: 'blocks', key: 'BIL-2' }] });
    expect(plain).not.toHaveProperty('comments');
    expect(plain).not.toHaveProperty('history');
    expect(plain).not.toHaveProperty('id');

    const full = service.get(test.worker, 'BIL-1', { comments: true, history: true });
    expect(full.comments).toMatchObject([{ body: 'Done.' }]);
    expect(full.history?.map((entry) => entry.field)).toEqual(['created', 'relation']);
  });
});
