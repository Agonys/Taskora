import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CommentsService } from '../comments/comments.service.js';
import type { TokenRole } from '../common/actor.js';
import { ProjectsService } from '../projects/projects.service.js';
import { ALL_PROJECTS, startTestApp, type TestApp } from '../testApp.js';
import { TicketsService } from '../tickets/tickets.service.js';
import { TokensService } from '../tokens/tokens.service.js';

const CREATED = '2025-03-01T10:00:00.000Z';
const imported = { project: 'BIL', title: 'Old', createdAt: CREATED };

let test: TestApp;
let clients: Client[];

afterEach(async () => {
  for (const client of clients) await client.close();
  await test.close();
});

async function start(allowImport: boolean) {
  test = await startTestApp({ allowImport });
  clients = [];
  await test.app.listen(0, '127.0.0.1');
  const orchestrator = await connect('orchestrator');
  test.app.get(ProjectsService).create(test.user, { name: 'Billing', keyPrefix: 'BIL' });

  return orchestrator;
}

async function connect(role: TokenRole): Promise<Client> {
  const { secret } = test.app
    .get(TokensService)
    .create(test.user, { name: `${role} 2`, role, projectAccess: ALL_PROJECTS });
  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL('/mcp', await test.app.getUrl()), {
      requestInit: { headers: { Authorization: `Bearer ${secret}` } },
    }),
  );
  clients.push(client);

  return client;
}

/** The answer's text, whether the tool did it or refused. */
async function call(client: Client, name: string, input: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: input });
  const [content] = result.content;
  if (content?.type !== 'text') throw new Error(`${name} answered no text.`);

  return content.text;
}

async function listImportTools(client: Client) {
  const { tools } = await client.listTools();

  return tools.map((tool) => tool.name).filter((name) => name.startsWith('import_'));
}

async function getTicket(client: Client, key: string) {
  const text = await call(client, 'get_ticket', { key, comments: true, history: true });

  return JSON.parse(text) as unknown;
}

describe('the import switch', () => {
  it('leaves the tools out while off, also for the orchestrator', async () => {
    const orchestrator = await start(false);

    expect(await listImportTools(orchestrator)).toEqual([]);
    await expect(
      orchestrator.callTool({ name: 'import_ticket', arguments: imported }),
    ).rejects.toThrow('import_ticket');
  });

  it('offers them to the orchestrator only', async () => {
    const orchestrator = await start(true);
    const worker = await connect('worker');

    expect(await listImportTools(orchestrator)).toEqual(['import_ticket', 'import_comment']);
    expect(await listImportTools(worker)).toEqual([]);
    await expect(worker.callTool({ name: 'import_ticket', arguments: imported })).rejects.toThrow(
      'import_ticket',
    );
  });

  it('is backed by services that refuse a worker', async () => {
    await start(true);
    const tickets = test.app.get(TicketsService);
    const comments = test.app.get(CommentsService);
    tickets.importTicket(test.orchestrator, imported);

    expect(() => tickets.importTicket(test.worker, imported)).toThrow('Workers can only');
    expect(() =>
      comments.importComment(test.worker, 'BIL-1', { body: 'Old', createdAt: CREATED }),
    ).toThrow('Workers can only');
  });
});

describe('attachment_commands', () => {
  it('says how to keep an old date while importing, to the orchestrator only', async () => {
    const orchestrator = await start(true);
    const worker = await connect('worker');
    await call(orchestrator, 'import_ticket', imported);

    expect(await call(orchestrator, 'attachment_commands', { key: 'BIL-1' })).toContain(
      'createdAt=',
    );
    expect(await call(worker, 'attachment_commands', { key: 'BIL-1' })).not.toContain('createdAt');
  });
});

describe('import_ticket', () => {
  let orchestrator: Client;

  beforeEach(async () => {
    orchestrator = await start(true);
  });

  it('keeps the number and the dates, in UTC, also in the history', async () => {
    const answer = await call(orchestrator, 'import_ticket', {
      ...imported,
      number: 7,
      status: 'Done',
      createdAt: '2025-03-01T11:00+01:00',
      updatedAt: '2025-03-04T10:00:00Z',
      startedAt: '2025-03-02T10:00:00.5Z',
      completedAt: '2025-03-03T05:00:00-05:00',
    });

    expect(answer).toBe('{"key":"BIL-7"}');
    expect(await getTicket(orchestrator, 'BIL-7')).toMatchObject({
      createdAt: CREATED,
      updatedAt: '2025-03-04T10:00:00.000Z',
      startedAt: '2025-03-02T10:00:00.500Z',
      completedAt: '2025-03-03T10:00:00.000Z',
      history: [{ field: 'created', createdAt: CREATED }],
    });
  });

  it('makes up no dates that were not given', async () => {
    await call(orchestrator, 'import_ticket', { ...imported, status: 'Done' });

    expect(await getTicket(orchestrator, 'BIL-1')).toMatchObject({
      updatedAt: CREATED,
      startedAt: null,
      completedAt: null,
    });
  });

  it('counts on after the highest number, also after a lower one', async () => {
    const create = () => call(orchestrator, 'create_ticket', { project: 'BIL', title: 'New' });
    await call(orchestrator, 'import_ticket', { ...imported, number: 5 });
    await call(orchestrator, 'import_ticket', { ...imported, number: 2 });

    expect(await create()).toBe('{"key":"BIL-6"}');
    expect(await call(orchestrator, 'import_ticket', imported)).toBe('{"key":"BIL-7"}');
    expect(await create()).toBe('{"key":"BIL-8"}');
  });

  it('refuses a taken number, also a trashed one, and changes nothing', async () => {
    await call(orchestrator, 'import_ticket', { ...imported, number: 3 });
    expect(await call(orchestrator, 'import_ticket', { ...imported, number: 3 })).toContain(
      'BIL-3 is taken.',
    );
    await call(orchestrator, 'trash_ticket', { key: 'BIL-3' });

    expect(await call(orchestrator, 'import_ticket', { ...imported, number: 3 })).toContain(
      'BIL-3 is taken by a ticket in the trash',
    );
    expect(await call(orchestrator, 'create_ticket', { project: 'BIL', title: 'New' })).toBe(
      '{"key":"BIL-4"}',
    );
  });

  it.each([
    ['no time zone', { createdAt: '2025-03-01T10:00:00' }, 'with a zone'],
    ['a date without a time', { createdAt: '2025-03-01' }, 'ISO 8601'],
    ['a day that does not exist', { createdAt: '2025-02-29T10:00:00Z' }, 'existing'],
    ['an hour that does not exist', { createdAt: '2025-03-01T24:00:00Z' }, 'existing'],
    ['a future date', { updatedAt: '2999-01-01T00:00:00Z' }, 'future'],
    ['an update before the creation', { updatedAt: '2025-03-01T10:00:00+01:00' }, 'before'],
    ['completedAt without Done', { completedAt: CREATED }, 'status Done'],
    ['a huge number', { number: 1_000_001 }, 'from 1 to'],
  ])('refuses %s and uses no number', async (_case, change, message) => {
    expect(await call(orchestrator, 'import_ticket', { ...imported, ...change })).toContain(
      message,
    );
    expect(await call(orchestrator, 'import_ticket', imported)).toBe('{"key":"BIL-1"}');
  });
});

describe('import_comment', () => {
  let orchestrator: Client;

  beforeEach(async () => {
    orchestrator = await start(true);
    await call(orchestrator, 'import_ticket', imported);
  });

  it('keeps the date and the author, and leaves open questions as they are', async () => {
    const waiting = () => call(orchestrator, 'list_tickets', { project: 'BIL', waiting: true });
    const old = { key: 'BIL-1', body: 'Which one?', createdAt: '2025-03-01T11:00:00+01:00' };
    await call(orchestrator, 'import_comment', { ...old, author: 'Alex' });
    expect(await waiting()).toBe('{"tickets":[]}');

    await call(orchestrator, 'add_comment', { key: 'BIL-1', body: 'Now?', needsUser: true });
    await call(orchestrator, 'import_comment', old);

    expect(await waiting()).toContain('BIL-1');
    expect(await getTicket(orchestrator, 'BIL-1')).toMatchObject({
      comments: [
        { author: { name: 'Alex' }, createdAt: CREATED, needsUser: false, resolves: false },
        { body: 'Now?' },
        { author: { name: 'orchestrator 2' }, createdAt: CREATED },
      ],
    });
  });

  it.each([
    ['a date without a zone', { createdAt: '2025-03-01T10:00:00' }, 'with a zone'],
    ['an empty author', { author: ' ' }, 'author'],
    ['an empty body', { body: ' ' }, 'body'],
    ['an unknown ticket', { key: 'BIL-9' }, 'no ticket'],
  ])('refuses %s and adds nothing', async (_case, change, message) => {
    const input = { key: 'BIL-1', body: 'Old', createdAt: CREATED, ...change };

    expect(await call(orchestrator, 'import_comment', input)).toContain(message);
    expect(await getTicket(orchestrator, 'BIL-1')).toMatchObject({ comments: [] });
  });
});

describe('an archived project', () => {
  it('refuses the import tools and says why', async () => {
    const orchestrator = await start(true);
    await call(orchestrator, 'import_ticket', imported);
    await call(orchestrator, 'update_project', { key: 'BIL', archived: true });

    for (const [name, input] of [
      ['import_ticket', imported],
      ['import_comment', { key: 'BIL-1', body: 'Old', createdAt: CREATED }],
    ] as const) {
      expect(await call(orchestrator, name, input)).toContain('The project BIL is archived');
    }
  });
});
