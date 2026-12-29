import type { Client } from '@modelcontextprotocol/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AttachmentsService } from '../attachments/attachments.service.js';
import type { TokenRole } from '../common/actor.js';
import { DATABASE, type Database } from '../database/database.module.js';
import { ProjectsService } from '../projects/projects.service.js';
import { ALL_PROJECTS, startTestApp, type TestApp } from '../testApp.js';
import { TokensService } from '../tokens/tokens.service.js';
import { answer, call, connect, json, refusal } from './testClient.js';

let test: TestApp;
let url: URL;
let orchestrator: Client;
let worker: Client;

beforeEach(async () => {
  test = await startTestApp();
  await test.app.listen(0, '127.0.0.1');
  url = new URL('/mcp', await test.app.getUrl());
  orchestrator = await connect(url, createToken('orchestrator').secret);
  worker = await connect(url, createToken('worker').secret);
  test.app.get(ProjectsService).create(test.user, { name: 'Billing', keyPrefix: 'BIL' });
  await call(orchestrator, 'create_ticket', { project: 'BIL', title: 'First' });
});

afterEach(async () => {
  await orchestrator.close();
  await worker.close();
  await test.close();
});

function createToken(role: TokenRole) {
  return test.app
    .get(TokensService)
    .create(test.user, { name: `${role} agent`, role, projectAccess: ALL_PROJECTS });
}

describe('the endpoint', () => {
  it('offers the tools of the spec, each with a description', async () => {
    const { tools } = await orchestrator.listTools();

    expect(tools.map((tool) => tool.name).sort()).toEqual([
      'add_comment',
      'attachment_commands',
      'create_ticket',
      'delete_attachment',
      'delete_comment',
      'edit_comment',
      'get_ticket',
      'link_tickets',
      'list_labels',
      'list_projects',
      'list_tickets',
      'restore_ticket',
      'trash_ticket',
      'update_project',
      'update_ticket',
    ]);
    expect(tools.every((tool) => tool.description)).toBe(true);
  });

  it.each([
    ['no header', {}],
    ['an unknown token', { Authorization: 'Bearer tsk_unknown' }],
    ['another scheme', { Authorization: 'Basic abc' }],
  ])('refuses %s', async (_case, headers: Record<string, string>) => {
    const response = await fetch(url, { method: 'POST', headers });

    expect(response.status).toBe(401);
    expect(response.headers.get('www-authenticate')).toMatch(/^Bearer /);
  });

  it('refuses a token as soon as it is revoked', async () => {
    const token = createToken('orchestrator');
    const client = await connect(url, token.secret);
    await answer(client, 'list_projects');

    test.app.get(TokensService).revoke(test.user, token.id);

    await expect(client.callTool({ name: 'list_projects' })).rejects.toThrow();
    await expect(connect(url, token.secret)).rejects.toThrow();
    await client.close();
  });

  it('keeps the messages of unexpected errors to itself', async () => {
    test.app.get<Database>(DATABASE).$client.exec('drop table relations');

    expect(await refusal(orchestrator, 'get_ticket', { key: 'BIL-1' })).toBe(
      'The server failed. Try again, and tell the user if it keeps failing.',
    );
  });
});

describe('projects', () => {
  it('lists, renames and archives them', async () => {
    test.app.get(ProjectsService).create(test.user, { name: 'Web', keyPrefix: 'WEB' });
    await answer(orchestrator, 'update_project', { key: 'WEB', name: 'Site', archived: true });

    expect(await json(orchestrator, 'list_projects')).toEqual([
      { key: 'BIL', name: 'Billing' },
      { key: 'WEB', name: 'Site', archived: true },
    ]);
  });

  it('refuses to rename an archived one until it is unarchived', async () => {
    await answer(orchestrator, 'update_project', { key: 'BIL', archived: true });

    const rename = { key: 'BIL', name: 'Invoices' };
    expect(await refusal(orchestrator, 'update_project', rename)).toBe(
      "The project BIL is archived, so its name can't be changed. Unarchive it first.",
    );
    await answer(orchestrator, 'update_project', { key: 'BIL', archived: false });
    await answer(orchestrator, 'update_project', rename);

    expect(await json(orchestrator, 'list_projects')).toEqual([{ key: 'BIL', name: 'Invoices' }]);
  });

  it.each(['orchestrator', 'worker'] as const)('cannot be created by a %s', async (role) => {
    const client = role === 'orchestrator' ? orchestrator : worker;
    const input = { name: 'Web', keyPrefix: 'WEB' };

    await expect(client.callTool({ name: 'create_project', arguments: input })).rejects.toThrow(
      'create_project',
    );
    expect(await json(orchestrator, 'list_projects')).toEqual([{ key: 'BIL', name: 'Billing' }]);
  });
});

describe('tickets', () => {
  it('lists what is set on each ticket, filtered and limited', async () => {
    await answer(orchestrator, 'create_ticket', {
      project: 'BIL',
      title: 'Second',
      status: 'Todo',
      labels: ['api'],
      description: 'Long text',
    });
    const updatedAt = expect.any(String) as unknown;
    const second = { key: 'BIL-2', title: 'Second', status: 'Todo', labels: ['api'], updatedAt };

    for (const filter of [{ status: ['Todo'] }, { label: 'api' }, { text: 'long' }]) {
      expect(await json(orchestrator, 'list_tickets', { project: 'BIL', ...filter })).toEqual({
        tickets: [second],
      });
    }
  });

  it('lists 20 unless told otherwise', async () => {
    for (let number = 2; number <= 21; number++) {
      await answer(orchestrator, 'create_ticket', { project: 'BIL', title: `${number}` });
    }

    expect(await json(orchestrator, 'list_tickets', { project: 'BIL' })).toMatchObject({
      tickets: { length: 20 },
      nextOffset: 20,
    });
  });

  it('lists what waits for the user until the question is resolved', async () => {
    const waiting = { project: 'BIL', waiting: true };
    await answer(worker, 'add_comment', { key: 'BIL-1', body: 'Which one?', needsUser: true });
    expect(await json(orchestrator, 'list_tickets', waiting)).toMatchObject({
      tickets: [{ key: 'BIL-1' }],
    });

    await answer(orchestrator, 'add_comment', { key: 'BIL-1', body: 'This.', resolves: true });

    expect(await json(orchestrator, 'list_tickets', waiting)).toEqual({ tickets: [] });
  });

  it('lists nothing as waiting in an archived project', async () => {
    await answer(worker, 'add_comment', { key: 'BIL-1', body: 'Which one?', needsUser: true });
    await answer(orchestrator, 'update_project', { key: 'BIL', archived: true });

    const waiting = { project: 'BIL', waiting: true };
    expect(await json(orchestrator, 'list_tickets', waiting)).toEqual({ tickets: [] });
  });

  it('writes the author and leaves comments and history out unless asked', async () => {
    expect(await json(worker, 'add_comment', { key: 'BIL-1', body: 'Done.' })).toEqual({ id: 1 });

    const plain = await json(worker, 'get_ticket', { key: 'BIL-1' });
    expect(plain).toMatchObject({ key: 'BIL-1', title: 'First', relations: [] });
    expect(plain).not.toHaveProperty('comments');
    expect(plain).not.toHaveProperty('history');

    const full = await json(worker, 'get_ticket', { key: 'BIL-1', comments: true, history: true });
    expect(full).toMatchObject({
      comments: [{ body: 'Done.', author: { role: 'worker', name: 'worker agent' } }],
      history: [{ field: 'created', author: { role: 'orchestrator', name: 'orchestrator agent' } }],
    });
  });

  it('shortens long values in the history, but not in the ticket', async () => {
    const description = 'Long text. '.repeat(100);
    await answer(orchestrator, 'update_ticket', { key: 'BIL-1', description, version: 1 });

    const ticket = await json(orchestrator, 'get_ticket', { key: 'BIL-1', history: true });

    expect(ticket).toMatchObject({
      description,
      history: [
        { field: 'created', oldValue: null, newValue: 'BIL-1' },
        {
          field: 'description',
          oldValue: '',
          newValue: `${description.slice(0, 80)}… (1100 characters)`,
        },
      ],
    });
  });

  it('answers an update with key, status and version', async () => {
    const input = { key: 'BIL-1', title: 'Better', status: 'In Progress', version: 1 };

    expect(await json(orchestrator, 'update_ticket', input)).toEqual({
      key: 'BIL-1',
      status: 'In Progress',
      version: 2,
    });
  });

  it('says to read again when the version is stale or missing', async () => {
    const input = { key: 'BIL-1', title: 'Better' };

    expect(await refusal(orchestrator, 'update_ticket', input)).toContain('Read the ticket again');
  });

  it('trashes and restores', async () => {
    await answer(orchestrator, 'trash_ticket', { key: 'BIL-1' });
    expect(await json(orchestrator, 'list_tickets', { project: 'BIL' })).toEqual({ tickets: [] });
    expect(await json(orchestrator, 'list_tickets', { project: 'BIL', trash: true })).toMatchObject(
      {
        tickets: [{ key: 'BIL-1' }],
      },
    );
    expect(await refusal(orchestrator, 'update_ticket', { key: 'BIL-1' })).toContain(
      'Restore it first',
    );

    await answer(orchestrator, 'restore_ticket', { key: 'BIL-1' });

    expect(await json(orchestrator, 'list_tickets', { project: 'BIL' })).toMatchObject({
      tickets: [{ key: 'BIL-1' }],
    });
  });

  it('links and unlinks', async () => {
    await answer(orchestrator, 'create_ticket', { project: 'BIL', title: 'Second' });
    const link = { from: 'BIL-1', to: 'BIL-2', type: 'blocks' };

    await answer(orchestrator, 'link_tickets', link);
    expect(await json(orchestrator, 'get_ticket', { key: 'BIL-2' })).toMatchObject({
      relations: [{ kind: 'blocked_by', key: 'BIL-1' }],
    });

    await answer(orchestrator, 'link_tickets', { ...link, remove: true });
    expect(await json(orchestrator, 'get_ticket', { key: 'BIL-2' })).toMatchObject({
      relations: [],
    });
  });

  it.each([
    ['an unknown status', 'update_ticket', { key: 'BIL-1', status: 'Doing' }, 'In Progress'],
    ['an unknown field', 'update_ticket', { key: 'BIL-1', state: 'Done' }, 'state'],
    ['a missing title', 'create_ticket', { project: 'BIL' }, 'title'],
    ['a limit of 0', 'list_tickets', { project: 'BIL', limit: 0 }, 'limit'],
    ['a negative offset', 'list_tickets', { project: 'BIL', offset: -1 }, 'offset'],
    ['no statuses', 'list_tickets', { project: 'BIL', status: [] }, 'status'],
    [
      'a day as changedSince',
      'list_tickets',
      { project: 'BIL', changedSince: '2026-01-01' },
      'ISO',
    ],
    [
      'a date that does not exist',
      'update_ticket',
      { key: 'BIL-1', dueDate: '2026-02-30' },
      'YYYY',
    ],
  ])('refuses %s', async (_case, tool, input, message) => {
    expect(await refusal(orchestrator, tool, input)).toContain(message);
  });
});

describe('a worker', () => {
  it('can list, read and comment', async () => {
    await answer(worker, 'list_projects');
    await answer(worker, 'list_tickets', { project: 'BIL' });
    await answer(worker, 'get_ticket', { key: 'BIL-1' });
    await answer(worker, 'add_comment', { key: 'BIL-1', body: 'Note' });
  });

  it.each([
    ['update_project', { key: 'BIL', archived: true }],
    ['create_ticket', { project: 'BIL', title: 'Mine' }],
    ['update_ticket', { key: 'BIL-1', status: 'Done' }],
    ['trash_ticket', { key: 'BIL-1' }],
    ['restore_ticket', { key: 'BIL-1' }],
    ['link_tickets', { from: 'BIL-1', to: 'BIL-1', type: 'related' }],
  ])('cannot %s', async (tool, input) => {
    expect(await refusal(worker, tool, input)).toContain('Ask the orchestrator with add_comment');
  });

  it('cannot resolve a question', async () => {
    const input = { key: 'BIL-1', body: 'Closed', resolves: true };

    expect(await refusal(worker, 'add_comment', input)).toContain('without "resolves"');
  });
});

describe('attachments', () => {
  const attach = () =>
    test.app
      .get(AttachmentsService)
      .add(test.worker, 'BIL-1', { fileName: 'log.txt', data: Buffer.from('secret content') });

  it('are named in get_ticket, without their content', async () => {
    expect(await answer(worker, 'get_ticket', { key: 'BIL-1' })).not.toContain('attachments');
    const { id } = await attach();

    expect(await json(worker, 'get_ticket', { key: 'BIL-1' })).toMatchObject({
      attachments: [{ id, fileName: 'log.txt', size: 14 }],
    });
  });

  it('are moved with curl at the address the agent uses', async () => {
    const upload = await answer(worker, 'attachment_commands', { key: 'bil-1' });

    expect(upload).toContain(`'${url.origin}/api/tickets/BIL-1/attachments'`);
    expect(upload).not.toContain('Download');
    expect(upload).not.toContain('createdAt');
    await attach();
    expect(await answer(worker, 'attachment_commands', { key: 'BIL-1' })).toContain('Download');
    expect(await refusal(worker, 'attachment_commands', { key: 'BIL-9' })).toContain('no ticket');
  });

  it('are deleted by the orchestrator only', async () => {
    const { id } = await attach();

    expect(await refusal(worker, 'delete_attachment', { key: 'BIL-1', id })).toContain('Workers');
    expect(await answer(orchestrator, 'delete_attachment', { key: 'BIL-1', id })).toBe('Deleted.');
    expect(await refusal(orchestrator, 'delete_attachment', { key: 'BIL-1', id })).toContain(
      'no attachment',
    );
  });
});
