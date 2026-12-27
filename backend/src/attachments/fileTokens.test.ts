import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TokenRole } from '../common/actor.js';
import { answer, connect } from '../mcp/testClient.js';
import { ProjectsService } from '../projects/projects.service.js';
import { ALL_PROJECTS, startTestApp, type TestApp } from '../testApp.js';
import { TicketsService } from '../tickets/tickets.service.js';
import { TokensService } from '../tokens/tokens.service.js';
import type { AttachmentDto } from './attachments.dto.js';

const PATH = '/api/tickets/BIL-1/attachments';
const FILE = Buffer.from('log line');
const OLD = '2025-03-01T10:00:00.000Z';

let test: TestApp;

beforeEach(async () => {
  await start();
});

afterEach(async () => {
  vi.useRealTimers();
  await test.close();
});

async function start(allowImport = false) {
  test = await startTestApp({ allowImport });
  await test.app.listen(0, '127.0.0.1');
  test.app.get(ProjectsService).create(test.user, { name: 'Billing', keyPrefix: 'BIL' });
  const tickets = test.app.get(TicketsService);
  tickets.create(test.user, { project: 'BIL', title: 'First' });
  tickets.create(test.user, { project: 'BIL', title: 'Second' });
}

const http = () => request(test.app.getHttpServer());

/** An agent that has asked for the commands, with the token they carry. */
async function askForCommands(role: TokenRole, key = 'BIL-1') {
  const tokens = test.app.get(TokensService);
  const agent = tokens.create(test.user, {
    name: `${role} agent`,
    role,
    projectAccess: ALL_PROJECTS,
  });
  const url = new URL('/mcp', await test.app.getUrl());
  const client = await connect(url, agent.secret);
  const commands = await answer(client, 'attachment_commands', { key });
  await client.close();
  const secret = /Bearer (tfl_[\w-]+)/.exec(commands)?.[1];
  if (!secret) throw new Error(`No token in: ${commands}`);

  return { agentId: agent.id, commands, authorization: `Bearer ${secret}` };
}

function upload(authorization: string, path = PATH) {
  return http().post(path).set('Authorization', authorization).attach('file', FILE, 'log.txt');
}

const idOf = (response: { body: unknown }) => (response.body as AttachmentDto).id;

describe('the token in attachment_commands', () => {
  it('uploads and downloads as the agent that asked, also with a lowercase key', async () => {
    const { authorization, commands } = await askForCommands('worker', 'bil-1');

    const added = await upload(authorization).expect(201);

    expect(commands).not.toContain('TASKORA_TOKEN');
    expect(added.body).toMatchObject({ author: { role: 'worker', name: 'worker agent' } });
    const file = await http()
      .get(`${PATH}/${idOf(added)}`)
      .set('Authorization', authorization)
      .expect(200);
    expect(file.body).toEqual(FILE);
  });

  it('comes with a download command that keeps errors out of the file', async () => {
    const { authorization } = await askForCommands('worker');
    await upload(authorization).expect(201);

    const { commands } = await askForCommands('worker');

    expect(commands).toMatch(/^Upload .*: curl -sS --fail-with-body /m);
    expect(commands).toMatch(/^Download: curl -sS --fail -H /m);
  });

  it('works on no other ticket, route or MCP, also for the orchestrator', async () => {
    const { authorization } = await askForCommands('orchestrator');
    const id = idOf(await upload(authorization).expect(201));
    const other = '/api/tickets/BIL-2/attachments';

    await upload(authorization, other).expect(401);
    await http().get(`${other}/${id}`).set('Authorization', authorization).expect(401);
    await http().get(PATH).set('Authorization', authorization).expect(401);
    await http().delete(`${PATH}/${id}`).set('Authorization', authorization).expect(401);
    await http().get('/api/tickets/BIL-1').set('Authorization', authorization).expect(401);
    await http().post('/mcp').set('Authorization', authorization).expect(401);
  });

  it('expires after 10 minutes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { authorization } = await askForCommands('worker');

    vi.advanceTimersByTime(10 * 60_000 - 1);
    await upload(authorization).expect(201);
    vi.advanceTimersByTime(1);

    await upload(authorization).expect(401);
  });

  it('stops when the token that asked for it is revoked', async () => {
    const { agentId, authorization } = await askForCommands('worker');

    test.app.get(TokensService).revoke(test.user, agentId);

    await upload(authorization).expect(401);
  });

  it("keeps the role's limits on old dates and authors", async () => {
    await test.close();
    await start(true);
    const old = `${PATH}?createdAt=${OLD}&author=Ann`;

    await upload((await askForCommands('worker')).authorization, old).expect(403);
    const added = await upload((await askForCommands('orchestrator')).authorization, old);

    expect(added.body).toMatchObject({ createdAt: OLD, author: { name: 'Ann' } });
  });
});
