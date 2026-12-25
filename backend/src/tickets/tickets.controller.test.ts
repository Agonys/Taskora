import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ProjectsService } from '../projects/projects.service.js';
import { ticketDetailSchema } from '../ticket-views/ticket-views.api.dto.js';
import { logInToApp, startTestApp, type TestApp } from '../testApp.js';
import { ticketSchema } from './tickets.api.dto.js';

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

const create = () =>
  web.post('/api/tickets').send({ project: 'BIL', title: 'Fix totals' }).expect(201);

const readTicket = async () =>
  ticketDetailSchema.parse((await web.get('/api/tickets/BIL-1').expect(200)).body);

describe('changing tickets', () => {
  it('creates a ticket and answers with it', async () => {
    const response = await create();

    expect(ticketSchema.parse(response.body)).toMatchObject({ key: 'BIL-1', status: 'Backlog' });
  });

  it('changes the status, and history says the user did', async () => {
    await create();

    await web.patch('/api/tickets/BIL-1').send({ status: 'Done' }).expect(200);

    const ticket = await readTicket();
    expect(ticket.completedAt).not.toBeNull();
    expect(ticket.history.at(-1)).toMatchObject({
      field: 'status',
      newValue: 'Done',
      author: { role: 'user', name: 'admin' },
    });
  });

  it('needs the current version to change the text', async () => {
    await create();
    await web.patch('/api/tickets/BIL-1').send({ title: 'New', version: 1 }).expect(200);

    await web.patch('/api/tickets/BIL-1').send({ title: 'Stale', version: 1 }).expect(409);
    await web.patch('/api/tickets/BIL-1').send({ description: 'No version' }).expect(409);

    expect(await readTicket()).toMatchObject({ title: 'New', description: '', version: 2 });
  });

  it.each([
    ['an unknown status', { status: 'Doing' }],
    ['a field the server sets', { key: 'BIL-9' }],
    ['labels that are not a list', { labels: 'bug' }],
    ['a date that does not exist', { dueDate: '2026-02-30' }],
  ])('refuses %s', async (_case, body) => {
    await create();

    await web.patch('/api/tickets/BIL-1').send(body).expect(400);
  });

  it('moves a ticket to the trash and back', async () => {
    await create();

    await web.delete('/api/tickets/BIL-1').expect(200);
    await web.patch('/api/tickets/BIL-1').send({ status: 'Todo' }).expect(409);
    const trash = await web.get('/api/tickets?project=BIL&trash=true').expect(200);
    expect(trash.body).toMatchObject([{ key: 'BIL-1' }]);
    await web.get('/api/tickets?project=BIL').expect(200, []);

    await web.post('/api/tickets/BIL-1/restore').expect(200);
    await web.post('/api/tickets/BIL-1/restore').expect(409);
    expect((await readTicket()).deletedAt).toBeNull();
  });

  it('answers 404 for an unknown ticket or project', async () => {
    await web.patch('/api/tickets/BIL-9').send({ status: 'Todo' }).expect(404);
    await web.delete('/api/tickets/BIL-9').expect(404);
    await web.post('/api/tickets').send({ project: 'NOPE', title: 'x' }).expect(404);
  });
});
