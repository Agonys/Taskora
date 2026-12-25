import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ProjectsService } from '../projects/projects.service.js';
import { logInToApp, startTestApp, type TestApp } from '../testApp.js';
import { TicketsService } from '../tickets/tickets.service.js';
import { waitingTicketSchema } from '../waiting/waiting.api.dto.js';
import { commentSchema } from './comments.api.dto.js';
import { CommentsService } from './comments.service.js';

let test: TestApp;
let web: Awaited<ReturnType<typeof logInToApp>>;

beforeEach(async () => {
  test = await startTestApp();
  test.app.get(ProjectsService).create(test.user, { name: 'Billing', keyPrefix: 'BIL' });
  test.app.get(TicketsService).create(test.user, { project: 'BIL', title: 'x' });
  web = await logInToApp(test.app);
});

afterEach(async () => {
  await test.close();
});

describe('POST /api/tickets/:key/comments', () => {
  it('comments as the user, which answers an open question', async () => {
    test.app.get(CommentsService).add(test.worker, 'BIL-1', { body: 'Which?', needsUser: true });
    const before = await web.get('/api/waiting').expect(200);
    expect(waitingTicketSchema.array().parse(before.body)).toMatchObject([
      { key: 'BIL-1', question: { body: 'Which?' } },
    ]);

    const response = await web
      .post('/api/tickets/BIL-1/comments')
      .send({ body: 'This one' })
      .expect(201);

    expect(commentSchema.parse(response.body).author).toEqual({ role: 'user', name: 'admin' });
    await web.get('/api/waiting').expect(200, []);
  });

  it('refuses an empty comment and an unknown ticket', async () => {
    await web.post('/api/tickets/BIL-1/comments').send({ body: ' ' }).expect(400);
    await web.post('/api/tickets/BIL-9/comments').send({ body: 'x' }).expect(404);
  });
});
