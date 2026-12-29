import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ProjectsService } from '../projects/projects.service.js';
import { logInToApp, startTestApp, type TestApp } from '../testApp.js';
import { TicketsService } from '../tickets/tickets.service.js';
import { LabelManagementService } from './labelManagement.service.js';

let test: TestApp;
let web: Awaited<ReturnType<typeof logInToApp>>;

beforeEach(async () => {
  test = await startTestApp();
  web = await logInToApp(test.app);
  const projects = test.app.get(ProjectsService);
  projects.create(test.user, { name: 'Billing', keyPrefix: 'BIL' });
  projects.create(test.user, { name: 'Website', keyPrefix: 'WEB' });
});

afterEach(async () => {
  await test.close();
});

const tickets = () => test.app.get(TicketsService);
const management = () => test.app.get(LabelManagementService);

const addTicket = (labels: string[], project = 'BIL') =>
  tickets().create(test.user, { project, title: 'x', labels });

const labelsOf = (key: string) => tickets().get(test.user, key).labels;

const listed = (project = 'BIL') =>
  management()
    .list(test.user, project)
    .map(({ name, tickets: count }) => [name, count]);

function idOf(name: string, project = 'BIL'): number {
  const label = management()
    .list(test.user, project)
    .find((other) => other.name === name);
  if (!label) throw new Error(`No label ${name}.`);

  return label.id;
}

describe('labels of a ticket', () => {
  it('are added to the project, reusing one that differs only in case', () => {
    addTicket(['UI', 'bug']);
    addTicket(['ui', ' Bug ', 'BUG']);
    addTicket(['ui'], 'WEB');

    expect(labelsOf('BIL-2')).toEqual(['UI', 'bug']);
    expect(listed()).toEqual([
      ['UI', 2],
      ['bug', 2],
    ]);
    expect(listed('WEB')).toEqual([['ui', 1]]);
  });

  it('keep the project label when the last ticket drops it', () => {
    addTicket(['bug']);
    tickets().update(test.user, 'BIL-1', { labels: [] });

    expect(listed()).toEqual([['bug', 0]]);
  });

  it('leave trashed tickets out of the count', () => {
    addTicket(['bug']);
    tickets().trash(test.user, 'BIL-1');

    expect(listed()).toEqual([['bug', 0]]);
    expect(labelsOf('BIL-1')).toEqual(['bug']);
  });

  it('are found and removed whatever their case', () => {
    addTicket(['Bug', 'ui']);

    expect(tickets().search({ projectIds: [1], label: 'bug' })).toHaveLength(1);
    expect(tickets().search({ projectIds: [1], label: 'bu' })).toHaveLength(0);
    tickets().update(test.user, 'BIL-1', { removeLabels: ['BUG'] });
    expect(labelsOf('BIL-1')).toEqual(['ui']);
  });

  it('are not created when the change is refused', () => {
    addTicket([]);

    expect(() =>
      tickets().update(test.user, 'BIL-1', { title: 'Other', labels: ['new'], version: 0 }),
    ).toThrow('current version');
    expect(listed()).toEqual([]);
  });
});

describe('the labels endpoints', () => {
  it('lists the labels of one project or of all', async () => {
    addTicket(['bug']);
    addTicket(['seo'], 'WEB');

    const one = await web.get('/api/labels?project=BIL').expect(200);
    const all = await web.get('/api/labels').expect(200);

    expect(one.body).toEqual([
      { id: idOf('bug'), project: 'BIL', name: 'bug', color: 'violet', tickets: 1 },
    ]);
    expect(all.body).toHaveLength(2);
  });

  it('defines a label, with a color in turn or the given one', async () => {
    const create = (body: object) => web.post('/api/labels').send(body);

    await create({ project: 'BIL', name: ' docs ' }).expect(201);
    await create({ project: 'BIL', name: 'api' }).expect(201);
    await create({ project: 'BIL', name: 'ux', color: '#FF6B6B' }).expect(201);

    expect(management().list(test.user, 'BIL')).toMatchObject([
      { name: 'api', color: 'teal' },
      { name: 'docs', color: 'violet' },
      { name: 'ux', color: '#ff6b6b' },
    ]);
  });

  it.each([
    ['a name that differs only in case', { name: 'BUG' }, 409],
    ['an empty name', { name: '  ' }, 400],
    ['a color too dark to see', { name: 'new', color: '#000080' }, 400],
  ])('refuses to define %s', async (_case, body, status) => {
    addTicket(['bug']);

    await web
      .post('/api/labels')
      .send({ project: 'BIL', ...body })
      .expect(status);

    expect(listed()).toEqual([['bug', 1]]);
  });

  it('renames a label everywhere and changes its color', async () => {
    addTicket(['bug']);
    addTicket(['bug', 'ui']);

    await web
      .patch(`/api/labels/${idOf('bug')}`)
      .send({ name: 'defect', color: 'red' })
      .expect(200);

    expect(labelsOf('BIL-1')).toEqual(['defect']);
    expect(labelsOf('BIL-2')).toEqual(['defect', 'ui']);
    expect(management().list(test.user, 'BIL')[0]).toMatchObject({ name: 'defect', color: 'red' });
  });

  it('changes the case of a name but takes no other label’s', async () => {
    addTicket(['bug', 'ui']);
    const id = idOf('bug');

    await web.patch(`/api/labels/${id}`).send({ name: 'Bug' }).expect(200);
    await web.patch(`/api/labels/${id}`).send({ name: 'UI' }).expect(409);

    expect(labelsOf('BIL-1')).toEqual(['Bug', 'ui']);
  });

  it('merges a label into another, also on a ticket that had both', async () => {
    addTicket(['bug']);
    addTicket(['bug', 'defect']);
    addTicket(['defect']);

    const response = await web
      .post(`/api/labels/${idOf('defect')}/merge`)
      .send({ into: idOf('bug') })
      .expect(200);

    expect(response.body).toMatchObject({ name: 'bug', tickets: 3 });
    expect(listed()).toEqual([['bug', 3]]);
    expect(labelsOf('BIL-2')).toEqual(['bug']);
    expect(labelsOf('BIL-3')).toEqual(['bug']);
  });

  it('merges only two labels of one project', async () => {
    addTicket(['bug']);
    addTicket(['bug'], 'WEB');
    const id = idOf('bug');

    await web.post(`/api/labels/${id}/merge`).send({ into: id }).expect(400);
    await web
      .post(`/api/labels/${id}/merge`)
      .send({ into: idOf('bug', 'WEB') })
      .expect(400);

    expect(listed()).toEqual([['bug', 1]]);
  });

  it('deletes a label and takes it off the tickets', async () => {
    addTicket(['bug', 'ui']);

    await web.delete(`/api/labels/${idOf('bug')}`).expect(204);

    expect(labelsOf('BIL-1')).toEqual(['ui']);
    expect(listed()).toEqual([['ui', 1]]);
    await web.delete('/api/labels/999').expect(404);
  });

  it('changes nothing in an archived project', async () => {
    addTicket(['bug', 'ui']);
    test.app.get(ProjectsService).update(test.user, 'BIL', { archived: true });

    await web.post('/api/labels').send({ project: 'BIL', name: 'new' }).expect(409);
    await web
      .patch(`/api/labels/${idOf('bug')}`)
      .send({ color: 'red' })
      .expect(409);
    await web.delete(`/api/labels/${idOf('bug')}`).expect(409);
    await web
      .post(`/api/labels/${idOf('bug')}/merge`)
      .send({ into: idOf('ui') })
      .expect(409);

    expect(listed()).toEqual([
      ['bug', 1],
      ['ui', 1],
    ]);
  });

  it.each(['orchestrator', 'worker'] as const)('refuses changes by the %s', (role) => {
    addTicket(['bug', 'ui']);
    const actor = test[role];
    const id = idOf('bug');

    for (const change of [
      () => management().create(actor, { project: 'BIL', name: 'new' }),
      () => management().update(actor, id, { name: 'new' }),
      () => {
        management().delete(actor, id);
      },
      () => management().merge(actor, id, idOf('ui')),
    ]) {
      expect(change).toThrow('Only the user');
    }
    expect(management().list(actor, 'BIL')).toHaveLength(2);
  });

  it('needs a session', async () => {
    await request(test.app.getHttpServer()).get('/api/labels').expect(401);
  });
});
