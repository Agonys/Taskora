import type { Client } from '@modelcontextprotocol/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { TokenRole } from '../common/actor.js';
import { ProjectsService } from '../projects/projects.service.js';
import { ALL_PROJECTS, startTestApp, type TestApp } from '../testApp.js';
import { TokensService } from '../tokens/tokens.service.js';
import { answer, connect, json } from './testClient.js';

let test: TestApp;
let orchestrator: Client;
let worker: Client;

beforeEach(async () => {
  test = await startTestApp();
  await test.app.listen(0, '127.0.0.1');
  const url = new URL('/mcp', await test.app.getUrl());
  const connectAs = (role: TokenRole) => {
    const tokens = test.app.get(TokensService);

    return connect(
      url,
      tokens.create(test.user, { name: role, role, projectAccess: ALL_PROJECTS }).secret,
    );
  };
  orchestrator = await connectAs('orchestrator');
  worker = await connectAs('worker');
  test.app.get(ProjectsService).create(test.user, { name: 'Billing', keyPrefix: 'BIL' });
  await answer(orchestrator, 'create_ticket', { project: 'BIL', title: 'First' });
});

afterEach(async () => {
  await orchestrator.close();
  await worker.close();
  await test.close();
});

describe('list_tickets', () => {
  it('lists priority, parent and unfinished blockers', async () => {
    for (const title of ['Second', 'Third']) {
      await answer(orchestrator, 'create_ticket', { project: 'BIL', title, priority: 'high' });
    }
    await answer(orchestrator, 'link_tickets', { from: 'BIL-1', to: 'BIL-2', type: 'parent' });
    for (const from of ['BIL-1', 'BIL-3']) {
      await answer(orchestrator, 'link_tickets', { from, to: 'BIL-2', type: 'blocks' });
    }
    const second = () => json(worker, 'list_tickets', { project: 'BIL', text: 'Second' });

    expect(await second()).toMatchObject({
      tickets: [{ priority: 'high', parent: 'BIL-1', blockedBy: ['BIL-1', 'BIL-3'] }],
    });

    await answer(orchestrator, 'update_ticket', { key: 'BIL-1', status: 'Done' });
    await answer(orchestrator, 'trash_ticket', { key: 'BIL-3' });

    expect(await second()).not.toHaveProperty('tickets.0.blockedBy');
  });

  it('treats Ready to Deploy as unfinished, sorted between To Review and Done', async () => {
    for (const [title, status] of [
      ['Second', 'Done'],
      ['Third', 'Ready to Deploy'],
      ['Fourth', 'To Review'],
    ]) {
      await answer(orchestrator, 'create_ticket', { project: 'BIL', title, status });
    }
    await answer(orchestrator, 'link_tickets', { from: 'BIL-1', to: 'BIL-2', type: 'blocks' });
    await answer(orchestrator, 'update_ticket', { key: 'BIL-1', status: 'Ready to Deploy' });

    expect(await json(worker, 'list_tickets', { project: 'BIL', sort: 'status' })).toMatchObject({
      tickets: [{ key: 'BIL-4' }, {}, {}, { key: 'BIL-2', blockedBy: ['BIL-1'] }],
    });
    const ready = await json(worker, 'list_tickets', {
      project: 'BIL',
      status: ['Ready to Deploy'],
      sort: 'key',
      order: 'asc',
    });
    expect(ready).toMatchObject({ tickets: [{ key: 'BIL-1' }, { key: 'BIL-3' }] });
  });

  it('pages through several statuses in the asked order', async () => {
    for (const [title, status] of [
      ['Second', 'Todo'],
      ['Third', 'Done'],
      ['Fourth', 'Todo'],
    ]) {
      await answer(orchestrator, 'create_ticket', { project: 'BIL', title, status });
    }
    const input = {
      project: 'BIL',
      status: ['Backlog', 'Todo'],
      sort: 'key',
      order: 'desc',
      limit: 2,
    };

    expect(await json(worker, 'list_tickets', input)).toMatchObject({
      tickets: [{ key: 'BIL-4' }, { key: 'BIL-2' }],
      nextOffset: 2,
    });
    const last = await json(worker, 'list_tickets', { ...input, offset: 2 });
    expect(last).toMatchObject({ tickets: [{ key: 'BIL-1' }] });
    expect(last).not.toHaveProperty('nextOffset');
    expect(await json(worker, 'list_tickets', { ...input, limit: 3 })).not.toHaveProperty(
      'nextOffset',
    );
  });

  it('finds tickets by the text of their comments, page by page', async () => {
    await answer(orchestrator, 'create_ticket', { project: 'BIL', title: 'Second' });
    await answer(orchestrator, 'create_ticket', { project: 'BIL', title: 'Third' });
    for (const key of ['BIL-1', 'BIL-3']) {
      await answer(worker, 'add_comment', { key, body: 'Rounding fails here.' });
    }
    const input = { project: 'BIL', text: 'rounding', sort: 'key', limit: 1 };

    expect(await json(worker, 'list_tickets', input)).toMatchObject({
      tickets: [{ key: 'BIL-1' }],
      nextOffset: 1,
    });
    const last = await json(worker, 'list_tickets', { ...input, offset: 1 });
    expect(last).toMatchObject({ tickets: [{ key: 'BIL-3' }] });
    expect(last).not.toHaveProperty('nextOffset');
  });
});
