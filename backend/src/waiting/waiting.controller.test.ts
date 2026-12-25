import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ProjectsService } from '../projects/projects.service.js';
import { logInToApp, startTestApp, type TestApp } from '../testApp.js';
import { TicketsService } from '../tickets/tickets.service.js';
import { waitingTicketSchema } from './waiting.api.dto.js';

let test: TestApp;

beforeEach(async () => {
  test = await startTestApp();
});

afterEach(async () => {
  await test.close();
});

describe('GET /api/waiting', () => {
  it('lists what waits for review across projects', async () => {
    const projects = test.app.get(ProjectsService);
    const tickets = test.app.get(TicketsService);
    for (const keyPrefix of ['BIL', 'WEB']) {
      projects.create(test.user, { name: keyPrefix, keyPrefix });
      tickets.create(test.user, { project: keyPrefix, title: 'x', status: 'To Review' });
    }
    tickets.create(test.user, { project: 'BIL', title: 'not waiting' });
    const web = await logInToApp(test.app);

    const response = await web.get('/api/waiting').expect(200);

    const waiting = waitingTicketSchema.array().parse(response.body);
    expect(waiting.map((ticket) => ticket.key).sort()).toEqual(['BIL-1', 'WEB-1']);
    expect(waiting.map((ticket) => ticket.question)).toEqual([null, null]);
  });
});
