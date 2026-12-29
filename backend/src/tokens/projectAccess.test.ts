import type { Client } from '@modelcontextprotocol/client';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AttachmentsService } from '../attachments/attachments.service.js';
import { CommentsService } from '../comments/comments.service.js';
import type { TokenRole } from '../common/actor.js';
import { answer, call, connect, json, refusal } from '../mcp/testClient.js';
import { ProjectsService } from '../projects/projects.service.js';
import { RelationsService } from '../relations/relations.service.js';
import { ALL_PROJECTS, logInToApp, startTestApp, type TestApp } from '../testApp.js';
import { TicketsService } from '../tickets/tickets.service.js';
import { WaitingService } from '../waiting/waiting.service.js';
import type { ProjectAccessDto } from './tokens.dto.js';
import { TokensService } from './tokens.service.js';

// The boundary between projects: to a token without access, a project must look like none at all.
// SEC is the hidden one; NOP never exists, and stands for what SEC must look like.

const ONLY_BILLING = { allProjects: false, projects: ['BIL'] };
const CREATED = '2025-03-01T10:00:00.000Z';
/** Nothing of the hidden project may show up in an answer. */
const LEAK = /SEC|Hidden|zebra|secret/i;

let test: TestApp;
let url: URL;
let clients: Client[];
let hiddenFile: number;
let hiddenComment: number;

beforeEach(async () => {
  test = await startTestApp({ allowImport: true });
  clients = [];
  await test.app.listen(0, '127.0.0.1');
  url = new URL('/mcp', await test.app.getUrl());

  const projects = test.app.get(ProjectsService);
  projects.create(test.user, { name: 'Billing', keyPrefix: 'BIL' });
  projects.create(test.user, { name: 'Hidden plans', keyPrefix: 'SEC' });
  const tickets = test.app.get(TicketsService);
  for (const title of ['Invoice', 'Refund', 'Export']) {
    tickets.create(test.user, { project: 'BIL', title });
  }
  tickets.create(test.user, { project: 'SEC', title: 'Hidden roadmap', status: 'To Review' });

  // Every kind of link from a visible ticket into the hidden project.
  const relations = test.app.get(RelationsService);
  relations.link(test.user, { from: 'SEC-1', to: 'BIL-1', type: 'blocks' });
  relations.link(test.user, { from: 'SEC-1', to: 'BIL-2', type: 'parent' });
  relations.link(test.user, { from: 'BIL-3', to: 'SEC-1', type: 'related' });
  const comments = test.app.get(CommentsService);
  hiddenComment = comments.add(test.user, 'SEC-1', { body: 'zebra', needsUser: true }).id;
  const attachments = test.app.get(AttachmentsService);
  const file = { fileName: 'secret.txt', data: Buffer.from('zebra') };
  hiddenFile = (await attachments.add(test.user, 'SEC-1', file)).id;
});

afterEach(async () => {
  for (const client of clients) await client.close();
  await test.close();
});

function createToken(role: TokenRole, projectAccess: ProjectAccessDto = ONLY_BILLING) {
  const input = { name: `${role} agent`, role, projectAccess };

  return test.app.get(TokensService).create(test.user, input);
}

async function connectWith(secret: string): Promise<Client> {
  const client = await connect(url, secret);
  clients.push(client);

  return client;
}

const connectAs = (role: TokenRole, access?: ProjectAccessDto) =>
  connectWith(createToken(role, access).secret);

const setAccess = (tokenId: number, access: ProjectAccessDto) =>
  test.app.get(TokensService).setProjectAccess(test.user, tokenId, access);

/** What the user sees of the hidden ticket, to prove that nothing touched it. */
function hiddenState() {
  const { id } = test.app.get(TicketsService).findRecord(test.user, 'SEC-1');

  return {
    ticket: test.app.get(TicketsService).get(test.user, 'SEC-1'),
    comments: test.app.get(CommentsService).listForTicket(id),
    links: test.app.get(RelationsService).listForTicket(test.user, id),
    files: test.app.get(AttachmentsService).listForTicket(id),
  };
}

type Input = Record<string, unknown>;

/** Every tool that names a project or ticket, called on the given project. */
function callsOn(project: string): Record<string, Input[]> {
  const key = `${project}-1`;

  return {
    update_project: [{ key: project, name: 'Taken over' }],
    list_labels: [{ project }],
    list_tickets: [{ project }, { project, text: 'zebra' }, { project, waiting: true }],
    get_ticket: [{ key, comments: true, history: true }],
    create_ticket: [{ project, title: 'x' }],
    update_ticket: [{ key, status: 'Done' }],
    trash_ticket: [{ key }],
    restore_ticket: [{ key }],
    add_comment: [{ key, body: 'x' }],
    edit_comment: [{ key, id: hiddenComment, body: 'x' }],
    delete_comment: [{ key, id: hiddenComment }],
    link_tickets: [
      { from: key, to: 'BIL-3', type: 'blocks' },
      { from: 'BIL-3', to: key, type: 'parent' },
      { from: 'BIL-3', to: key, type: 'related', remove: true },
      { from: key, to: 'BIL-1', type: 'blocks', remove: true },
    ],
    attachment_commands: [{ key }],
    delete_attachment: [{ key, id: hiddenFile }],
    import_ticket: [{ project, title: 'x', createdAt: CREATED, number: 1 }],
    import_comment: [{ key, body: 'x', createdAt: CREATED }],
  };
}

describe('MCP with access to some projects', () => {
  it('has every tool covered here', async () => {
    const { tools } = await (await connectAs('orchestrator')).listTools();

    // A new tool has to be added to `callsOn`, or be harmless like `list_projects`.
    expect(tools.map((tool) => tool.name).sort()).toEqual(
      ['list_projects', ...Object.keys(callsOn('SEC'))].sort(),
    );
  });

  it.each(['orchestrator', 'worker'] as const)(
    'answers the %s about a hidden project as about one that does not exist',
    async (role) => {
      const client = await connectAs(role);
      const before = hiddenState();
      const tools = (await client.listTools()).tools.map((tool) => tool.name);
      const missing = callsOn('NOP');

      for (const [name, inputs] of Object.entries(callsOn('SEC'))) {
        if (!tools.includes(name)) continue;
        for (const [index, input] of inputs.entries()) {
          const hidden = await call(client, name, input);
          const none = await call(client, name, missing[name]?.[index]);

          expect(hidden.isError, name).toBe(true);
          expect(hidden.text.replaceAll('SEC', 'NOP'), name).toBe(none.text);
        }
      }

      expect(hiddenState()).toEqual(before);
    },
  );

  it('lists only the chosen projects', async () => {
    const client = await connectAs('worker');

    expect(await json(client, 'list_projects')).toEqual([{ key: 'BIL', name: 'Billing' }]);
  });

  it('shows nothing of a hidden project through links, lists, search or history', async () => {
    const client = await connectAs('orchestrator');

    for (const key of ['BIL-1', 'BIL-2', 'BIL-3']) {
      const text = await answer(client, 'get_ticket', { key, comments: true, history: true });
      expect(text).not.toMatch(LEAK);
      expect(JSON.parse(text)).toMatchObject({ relations: [] });
    }
    const list = await answer(client, 'list_tickets', { project: 'BIL' });
    expect(list).not.toMatch(LEAK);
    expect(list).not.toMatch(/blockedBy|parent/);
    for (const input of [{ text: 'zebra' }, { text: 'SEC' }, { waiting: true }]) {
      expect(await json(client, 'list_tickets', { project: 'BIL', ...input })).toEqual({
        tickets: [],
      });
    }
  });

  it('keeps the links and history between the chosen projects', async () => {
    const client = await connectAs('orchestrator');

    await answer(client, 'link_tickets', { from: 'BIL-1', to: 'BIL-3', type: 'blocks' });

    expect(await json(client, 'get_ticket', { key: 'BIL-3', history: true })).toMatchObject({
      relations: [{ kind: 'blocked_by', key: 'BIL-1' }],
      history: [{ field: 'created' }, { newValue: 'blocked_by BIL-1' }],
    });
  });

  it('leaves out of the history a removed link to a hidden project', async () => {
    const relations = test.app.get(RelationsService);
    relations.link(test.user, { from: 'SEC-1', to: 'BIL-1', type: 'blocks', remove: true });
    const client = await connectAs('worker');

    expect(await answer(client, 'get_ticket', { key: 'BIL-1', history: true })).not.toMatch(LEAK);
  });

  it('refuses a second parent without naming the hidden first one', async () => {
    const client = await connectAs('orchestrator');

    const text = await refusal(client, 'link_tickets', {
      from: 'BIL-1',
      to: 'BIL-2',
      type: 'parent',
    });

    expect(text).toBe("BIL-2 can't be given a parent. Ask the user.");
  });

  it('refuses a cycle through a hidden project without naming its tickets', async () => {
    const relations = test.app.get(RelationsService);
    relations.link(test.user, { from: 'BIL-3', to: 'SEC-1', type: 'blocks' });
    const client = await connectAs('orchestrator');

    // BIL-3 blocks SEC-1, which blocks BIL-1.
    const text = await refusal(client, 'link_tickets', {
      from: 'BIL-1',
      to: 'BIL-3',
      type: 'blocks',
    });

    expect(text).toContain('cycle');
    expect(text).not.toMatch(LEAK);
  });

  it('gives waiting tickets of the chosen projects only', () => {
    const tokens = test.app.get(TokensService);
    const actor = tokens.authenticate(createToken('orchestrator').secret);
    if (!actor) throw new Error('The token does not work.');

    expect(test.app.get(WaitingService).list(actor)).toEqual([]);
    expect(test.app.get(WaitingService).list(test.orchestrator)).toHaveLength(1);
  });
});

describe('changing the access', () => {
  it('applies on the next request of an open connection', async () => {
    const token = createToken('orchestrator');
    const client = await connectWith(token.secret);
    await refusal(client, 'get_ticket', { key: 'SEC-1' });

    setAccess(token.id, { allProjects: false, projects: ['BIL', 'SEC'] });
    await answer(client, 'get_ticket', { key: 'SEC-1' });

    setAccess(token.id, { allProjects: false, projects: ['SEC'] });
    await refusal(client, 'get_ticket', { key: 'BIL-1' });
    await answer(client, 'get_ticket', { key: 'SEC-1' });
  });

  it('includes later projects with all projects, not with a list', async () => {
    const all = await connectAs('worker', ALL_PROJECTS);
    const listed = await connectAs('worker', { allProjects: false, projects: ['BIL', 'SEC'] });

    test.app.get(ProjectsService).create(test.user, { name: 'Web', keyPrefix: 'WEB' });

    expect(await answer(all, 'list_projects')).toContain('WEB');
    expect(await answer(listed, 'list_projects')).not.toContain('WEB');
  });
});

describe('attached files over HTTP', () => {
  const http = () => request(test.app.getHttpServer());
  const path = (key: string) => `/api/tickets/${key}/attachments`;

  /** The status and message of every attachment route, for one project's first ticket. */
  async function tryRoutes(authorization: string, project: string) {
    const files = path(`${project}-1`);
    const responses = [
      await http().get(files).set('Authorization', authorization),
      await http().get(`${files}/${hiddenFile}`).set('Authorization', authorization),
      await http()
        .post(files)
        .set('Authorization', authorization)
        .attach('file', Buffer.from('x'), 'x.txt'),
      await http().delete(`${files}/${hiddenFile}`).set('Authorization', authorization),
    ];

    return responses.map(({ status, body }) => ({
      status,
      message: (body as { message: string }).message.replaceAll(project, 'XXX'),
    }));
  }

  it.each(['orchestrator', 'worker'] as const)(
    'are not found for the %s in a hidden project',
    async (role) => {
      const authorization = `Bearer ${createToken(role).secret}`;
      const before = hiddenState();

      const hidden = await tryRoutes(authorization, 'SEC');

      expect(hidden).toEqual(await tryRoutes(authorization, 'NOP'));
      expect(hidden.map(({ status }) => status).slice(0, 3)).toEqual([404, 404, 404]);
      expect(hiddenState()).toEqual(before);
    },
  );

  it("can't be reached by their id through a visible ticket", async () => {
    const authorization = `Bearer ${createToken('orchestrator').secret}`;

    await http()
      .get(`${path('BIL-1')}/${hiddenFile}`)
      .set('Authorization', authorization)
      .expect(404);
    await http()
      .delete(`${path('BIL-1')}/${hiddenFile}`)
      .set('Authorization', authorization)
      .expect(404);
  });

  it('are closed to a temporary token as soon as the access is taken away', async () => {
    const token = createToken('orchestrator', ALL_PROJECTS);
    const client = await connectWith(token.secret);
    const commands = await answer(client, 'attachment_commands', { key: 'SEC-1' });
    const temporary = `Bearer ${/Bearer (tfl_[\w-]+)/.exec(commands)?.[1] ?? ''}`;
    await http()
      .get(`${path('SEC-1')}/${hiddenFile}`)
      .set('Authorization', temporary)
      .expect(200);

    setAccess(token.id, ONLY_BILLING);

    await http()
      .get(`${path('SEC-1')}/${hiddenFile}`)
      .set('Authorization', temporary)
      .expect(404);
    await http()
      .post(path('SEC-1'))
      .set('Authorization', temporary)
      .attach('file', Buffer.from('x'), 'x.txt')
      .expect(404);
  });
});

describe('the rest of the API', () => {
  it('takes no agent token, so only the web page reaches it', async () => {
    const { secret, id } = createToken('orchestrator', ALL_PROJECTS);
    const paths = [
      '/api/projects',
      '/api/projects/SEC/icon',
      '/api/tickets?project=SEC',
      '/api/tickets/SEC-1',
      '/api/waiting',
      '/api/tokens',
    ];

    for (const path of paths) {
      await request(test.app.getHttpServer())
        .get(path)
        .set('Authorization', `Bearer ${secret}`)
        .expect(401);
    }
    await request(test.app.getHttpServer())
      .put(`/api/tokens/${id}/project-access`)
      .set('Authorization', `Bearer ${secret}`)
      .send(ALL_PROJECTS)
      .expect(401);
  });

  it('lets the user choose and change the access', async () => {
    const web = await logInToApp(test.app);
    const create = { name: 'Claude', role: 'worker' };
    await web.post('/api/tokens').send(create).expect(400);
    await web
      .post('/api/tokens')
      .send({ ...create, projectAccess: { allProjects: false, projects: [] } })
      .expect(400);
    const created = await web
      .post('/api/tokens')
      .send({ ...create, projectAccess: ONLY_BILLING })
      .expect(201);
    const { id } = created.body as { id: number };

    expect(created.body).toMatchObject({ projectAccess: ONLY_BILLING });
    const changed = await web
      .put(`/api/tokens/${id}/project-access`)
      .send(ALL_PROJECTS)
      .expect(200);
    expect(changed.body).toMatchObject({ projectAccess: ALL_PROJECTS });
  });
});

describe('TokensService.setProjectAccess', () => {
  it.each([
    ['nothing chosen', { allProjects: false, projects: [] }, 'at least one'],
    ['all projects and a list', { allProjects: true, projects: ['BIL'] }, 'either'],
    ['an unknown project', { allProjects: false, projects: ['BIL', 'NOP'] }, 'no project NOP'],
  ])('refuses %s, and keeps what there was', (_case, access, message) => {
    const { id } = createToken('worker');
    const list = () => test.app.get(TokensService).list(test.user);
    const before = list();

    expect(() => setAccess(id, access)).toThrow(message);
    expect(list()).toEqual(before);
  });

  it('is only for the user, and only for tokens that are not revoked', () => {
    const service = test.app.get(TokensService);
    const { id } = createToken('worker');

    for (const actor of [test.orchestrator, test.worker]) {
      expect(() => service.setProjectAccess(actor, id, ALL_PROJECTS)).toThrow('web page');
    }
    service.revoke(test.user, id);
    expect(() => setAccess(id, ALL_PROJECTS)).toThrow('no active token');
  });
});
