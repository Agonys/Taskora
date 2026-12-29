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
  const client = (role: TokenRole) => {
    const token = test.app
      .get(TokensService)
      .create(test.user, { name: `${role} agent`, role, projectAccess: ALL_PROJECTS });

    return connect(url, token.secret);
  };
  orchestrator = await client('orchestrator');
  worker = await client('worker');
  test.app.get(ProjectsService).create(test.user, { name: 'Billing', keyPrefix: 'BIL' });
});

afterEach(async () => {
  await orchestrator.close();
  await worker.close();
  await test.close();
});

describe('labels over MCP', () => {
  it('lists the labels, new ones from tickets included, to every role', async () => {
    await answer(orchestrator, 'create_ticket', { project: 'BIL', title: 'a', labels: ['bug'] });
    await answer(orchestrator, 'update_ticket', { key: 'BIL-1', addLabels: ['BUG', 'ui'] });

    expect(await json(worker, 'list_labels', { project: 'BIL' })).toEqual([
      { name: 'bug', tickets: 1 },
      { name: 'ui', tickets: 1 },
    ]);
    expect(await json(orchestrator, 'list_tickets', { project: 'BIL' })).toMatchObject({
      tickets: [{ labels: ['bug', 'ui'] }],
    });
  });

  it('tells agents to look for a matching label first', async () => {
    const { tools } = await orchestrator.listTools();
    const describing = (name: string) => JSON.stringify(tools.find((tool) => tool.name === name));

    expect(describing('create_ticket')).toContain('Call list_labels first');
    expect(describing('update_ticket')).toContain('Call list_labels first');
  });
});
