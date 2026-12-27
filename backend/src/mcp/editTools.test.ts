import type { Client } from '@modelcontextprotocol/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { TokenRole } from '../common/actor.js';
import { ProjectsService } from '../projects/projects.service.js';
import { ALL_PROJECTS, startTestApp, type TestApp } from '../testApp.js';
import { TokensService } from '../tokens/tokens.service.js';
import { answer, connect, json, refusal } from './testClient.js';

let test: TestApp;
let orchestrator: Client;
let worker: Client;

beforeEach(async () => {
  test = await startTestApp();
  await test.app.listen(0, '127.0.0.1');
  const url = new URL('/mcp', await test.app.getUrl());
  const secret = (role: TokenRole) =>
    test.app.get(TokensService).create(test.user, { name: role, role, projectAccess: ALL_PROJECTS })
      .secret;
  orchestrator = await connect(url, secret('orchestrator'));
  worker = await connect(url, secret('worker'));
  test.app.get(ProjectsService).create(test.user, { name: 'Billing', keyPrefix: 'BIL' });
  await answer(orchestrator, 'create_ticket', { project: 'BIL', title: 'First' });
});

afterEach(async () => {
  await orchestrator.close();
  await worker.close();
  await test.close();
});

const read = () => json(orchestrator, 'get_ticket', { key: 'BIL-1', comments: true });

describe('comment tools', () => {
  it.each(['orchestrator', 'worker'])('edit and delete the own comment of a %s', async (role) => {
    const agent = role === 'worker' ? worker : orchestrator;
    await answer(agent, 'add_comment', { key: 'BIL-1', body: 'Old' });
    expect(await read()).not.toHaveProperty('commentsInTotal');

    expect(await json(agent, 'edit_comment', { key: 'BIL-1', id: 1, body: 'New' })).toEqual({
      id: 1,
    });
    expect(await read()).toMatchObject({ comments: [{ id: 1, body: 'New' }] });

    expect(await answer(agent, 'delete_comment', { key: 'BIL-1', id: 1 })).toBe('Deleted.');
    expect(await read()).toMatchObject({ comments: [], commentsInTotal: 1 });
  });

  it.each([
    ['edit_comment', { key: 'BIL-1', id: 1, body: 'New' }],
    ['delete_comment', { key: 'BIL-1', id: 1 }],
  ])("refuse %s on another's comment", async (tool, input) => {
    await answer(worker, 'add_comment', { key: 'BIL-1', body: 'Mine' });

    expect(await refusal(orchestrator, tool, input)).toContain("isn't yours");
  });

  it('leave nothing of a deleted comment in the history or the search', async () => {
    await answer(worker, 'add_comment', { key: 'BIL-1', body: 'Secret' });
    await answer(worker, 'delete_comment', { key: 'BIL-1', id: 1 });

    const ticket = await answer(worker, 'get_ticket', {
      key: 'BIL-1',
      comments: true,
      history: true,
    });
    expect(ticket).not.toContain('Secret');
    expect(await json(worker, 'list_tickets', { project: 'BIL', text: 'Secret' })).toEqual({
      tickets: [],
    });
  });
});

describe('update_ticket', () => {
  it('adds and removes labels and appends to the description', async () => {
    await answer(orchestrator, 'update_ticket', { key: 'BIL-1', addLabels: ['api', 'bug'] });
    await answer(orchestrator, 'update_ticket', {
      key: 'BIL-1',
      removeLabels: ['bug'],
      appendDescription: 'More.',
    });

    expect(await read()).toMatchObject({ labels: ['api'], description: 'More.' });
  });

  it('keeps every one of several appends sent at once', async () => {
    const texts = ['one', 'two', 'three', 'four', 'five'];

    await Promise.all(
      texts.map((appendDescription) =>
        answer(orchestrator, 'update_ticket', { key: 'BIL-1', appendDescription }),
      ),
    );

    const { description } = (await read()) as { description: string };
    expect(description.split('\n\n').sort()).toEqual([...texts].sort());
  });
});
