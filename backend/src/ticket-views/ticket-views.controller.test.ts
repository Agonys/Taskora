import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CommentsService } from '../comments/comments.service.js';
import { ProjectsService } from '../projects/projects.service.js';
import { RelationsService } from '../relations/relations.service.js';
import { logInToApp, startTestApp, type TestApp } from '../testApp.js';
import type { CreateTicketDto } from '../tickets/tickets.dto.js';
import { TicketsService } from '../tickets/tickets.service.js';
import { listedTicketSchema, ticketDetailSchema } from './ticket-views.api.dto.js';

let test: TestApp;
let web: Awaited<ReturnType<typeof logInToApp>>;

beforeEach(async () => {
  test = await startTestApp();
  test.app.get(ProjectsService).create(test.user, { name: 'Billing', keyPrefix: 'BIL' });
  web = await logInToApp(test.app);
});

afterEach(async () => {
  await test.close();
});

const create = (fields: Partial<CreateTicketDto> = {}) =>
  test.app.get(TicketsService).create(test.user, { project: 'BIL', title: 'x', ...fields });

async function listKeys(query: Record<string, string> = {}): Promise<string[]> {
  const response = await web
    .get('/api/tickets')
    .query({ project: 'BIL', ...query })
    .expect(200);

  return listedTicketSchema
    .array()
    .parse(response.body)
    .map((ticket) => ticket.key);
}

describe('GET /api/tickets', () => {
  it('lists every ticket unless given a limit', async () => {
    for (let index = 0; index < 25; index++) create();

    expect(await listKeys()).toHaveLength(25);
    expect(await listKeys({ limit: '2' })).toHaveLength(2);
  });

  it('filters by status, label and waiting, and searches the text', async () => {
    create({ title: 'Totals are 100% off', labels: ['bug'] });
    create({ description: 'about totals', status: 'To Review' });
    create({ title: 'Other' });

    expect(await listKeys({ label: 'bug' })).toEqual(['BIL-1']);
    expect(await listKeys({ status: 'To Review' })).toEqual(['BIL-2']);
    expect(await listKeys({ waiting: 'true' })).toEqual(['BIL-2']);
    expect(await listKeys({ waiting: 'false' })).toHaveLength(3);
    expect(await listKeys({ text: 'totals', sort: 'key' })).toEqual(['BIL-1', 'BIL-2']);
    expect(await listKeys({ text: '100%' })).toEqual(['BIL-1']);
  });

  it('finds nothing waiting in an archived project', async () => {
    create({ status: 'To Review' });
    test.app.get(ProjectsService).update(test.user, 'BIL', { archived: true });

    expect(await listKeys({ waiting: 'true' })).toEqual([]);
    expect(await listKeys()).toEqual(['BIL-1']);
  });

  it.each([
    ['key', ['BIL-1', 'BIL-2', 'BIL-3']],
    ['title', ['BIL-2', 'BIL-3', 'BIL-1']],
    ['status', ['BIL-3', 'BIL-1', 'BIL-2']],
    ['priority', ['BIL-2', 'BIL-1', 'BIL-3']],
    ['dueDate', ['BIL-3', 'BIL-1', 'BIL-2']],
  ])('sorts by %s', async (sort, expected) => {
    create({ title: 'cherry', status: 'To Review', priority: 'high', dueDate: '2027-02-01' });
    create({ title: 'Apple', status: 'Done', priority: 'low' });
    create({ title: 'banana', status: 'Todo', priority: 'urgent', dueDate: '2027-01-01' });

    expect(await listKeys({ sort })).toEqual(expected);
  });

  it('reverses the order, keeping tickets without a due date last', async () => {
    create({ dueDate: '2027-01-01' });
    create();
    create({ dueDate: '2027-02-01' });

    expect(await listKeys({ sort: 'dueDate', order: 'desc' })).toEqual(['BIL-3', 'BIL-1', 'BIL-2']);
    expect(await listKeys({ sort: 'key', order: 'desc' })).toEqual(['BIL-3', 'BIL-2', 'BIL-1']);
  });

  it.each(['', 'project=BIL&sort=id', 'project=BIL&limit=0', 'project=BIL&trash=yes'])(
    'refuses the query "%s"',
    async (query) => {
      await web.get(`/api/tickets?${query}`).expect(400);
    },
  );

  it('names the parent of a subtask, also when the filters leave the parent out', async () => {
    create({ title: 'Story' });
    create({ title: 'Part', labels: ['part'] });
    test.app.get(RelationsService).link(test.user, { from: 'BIL-1', to: 'BIL-2', type: 'parent' });
    const listParents = async (query: Record<string, string>) => {
      const response = await web.get('/api/tickets').query({ project: 'BIL', ...query });

      return listedTicketSchema
        .array()
        .parse(response.body)
        .map((ticket) => ticket.parent);
    };

    expect(await listParents({ label: 'part' })).toEqual([{ key: 'BIL-1', title: 'Story' }]);
    expect(await listParents({ sort: 'key' })).toEqual([null, { key: 'BIL-1', title: 'Story' }]);

    test.app.get(TicketsService).trash(test.user, 'BIL-1');
    expect(await listParents({ label: 'part' })).toEqual([null]);
  });

  it('answers 404 for an unknown project', async () => {
    await web.get('/api/tickets?project=NOPE').expect(404);
  });
});

describe('GET /api/tickets/:key', () => {
  it('answers with relations, comments and history', async () => {
    create();
    create({ title: 'Child' });
    test.app.get(RelationsService).link(test.user, { from: 'BIL-1', to: 'BIL-2', type: 'parent' });
    test.app.get(CommentsService).add(test.worker, 'BIL-1', { body: 'Hello' });

    const response = await web.get('/api/tickets/BIL-1').expect(200);

    const ticket = ticketDetailSchema.parse(response.body);
    expect(ticket.relations).toMatchObject([{ kind: 'child', key: 'BIL-2' }]);
    expect(ticket.comments).toMatchObject([{ body: 'Hello', author: { role: 'worker' } }]);
    expect(ticket.history.map((entry) => entry.field)).toEqual(['created', 'relation']);
  });

  it('answers 404 for an unknown ticket', async () => {
    await web.get('/api/tickets/BIL-1').expect(404);
  });
});
