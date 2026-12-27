import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ProjectsService } from '../projects/projects.service.js';
import { logInToApp, startTestApp, type TestApp } from '../testApp.js';
import { TicketsService } from '../tickets/tickets.service.js';
import { RelationsService } from './relations.service.js';

let test: TestApp;
let web: Awaited<ReturnType<typeof logInToApp>>;

beforeEach(async () => {
  test = await startTestApp();
  test.app.get(ProjectsService).create(test.user, { name: 'Billing', keyPrefix: 'BIL' });
  const tickets = test.app.get(TicketsService);
  tickets.create(test.user, { project: 'BIL', title: 'a' });
  tickets.create(test.user, { project: 'BIL', title: 'b' });
  web = await logInToApp(test.app);
});

afterEach(async () => {
  await test.close();
});

const link = { from: 'BIL-1', to: 'BIL-2', type: 'blocks' };

const readRelations = () => {
  const { id } = test.app.get(TicketsService).findRecord(test.user, 'BIL-1');

  return test.app.get(RelationsService).listForTicket(test.user, id);
};

describe('/api/relations', () => {
  it('links two tickets and unlinks them', async () => {
    await web.post('/api/relations').send(link).expect(204);
    expect(readRelations()).toMatchObject([{ kind: 'blocks', key: 'BIL-2' }]);

    await web.delete('/api/relations').query(link).expect(204);
    expect(readRelations()).toEqual([]);
  });

  it('refuses a cycle, a missing link and an unknown type', async () => {
    await web.post('/api/relations').send(link).expect(204);

    await web
      .post('/api/relations')
      .send({ ...link, from: 'BIL-2', to: 'BIL-1' })
      .expect(409);
    await web
      .delete('/api/relations')
      .query({ ...link, type: 'related' })
      .expect(404);
    await web
      .post('/api/relations')
      .send({ ...link, type: 'copies' })
      .expect(400);
  });
});
