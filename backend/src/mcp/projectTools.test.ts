import type { Client } from '@modelcontextprotocol/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { TokenRole } from '../common/actor.js';
import { startTestApp, type TestApp } from '../testApp.js';
import { TokensService } from '../tokens/tokens.service.js';
import { answer, connect, json, refusal } from './testClient.js';

let test: TestApp;
let orchestrator: Client;
let worker: Client;

beforeEach(async () => {
  test = await startTestApp();
  await test.app.listen(0, '127.0.0.1');
  const url = new URL('/mcp', await test.app.getUrl());
  const client = (role: TokenRole) => {
    const token = test.app.get(TokensService).create(test.user, { name: `${role} agent`, role });

    return connect(url, token.secret);
  };
  orchestrator = await client('orchestrator');
  worker = await client('worker');
  await answer(orchestrator, 'create_project', { name: 'Billing', keyPrefix: 'BIL' });
});

afterEach(async () => {
  await orchestrator.close();
  await worker.close();
  await test.close();
});

const listed = () => json(orchestrator, 'list_projects');
const billing = { key: 'BIL', name: 'Billing' };

describe('a project color', () => {
  it('is set on creation', async () => {
    await answer(orchestrator, 'create_project', { name: 'Web', keyPrefix: 'WEB', color: 'red' });

    expect(await listed()).toEqual([billing, { key: 'WEB', name: 'Web', color: 'red' }]);
  });

  it('is changed, kept by other changes and cleared with null', async () => {
    await answer(orchestrator, 'update_project', { key: 'BIL', color: '#FF6B6B' });
    await answer(orchestrator, 'update_project', { key: 'BIL', name: 'Invoices' });
    expect(await listed()).toEqual([{ key: 'BIL', name: 'Invoices', color: '#ff6b6b' }]);

    await answer(orchestrator, 'update_project', { key: 'BIL', color: null });

    expect(await listed()).toEqual([{ key: 'BIL', name: 'Invoices' }]);
  });

  it.each([
    ['an unknown name', 'crimson', 'Use one of red, orange'],
    ['a color too dark to see', '#000080', 'too dark'],
  ])('refuses %s, creating nothing', async (_case, color, message) => {
    const create = { name: 'Web', keyPrefix: 'WEB', color };

    expect(await refusal(orchestrator, 'create_project', create)).toContain(message);
    expect(await refusal(orchestrator, 'update_project', { key: 'BIL', color })).toContain(message);
    expect(await listed()).toEqual([billing]);
  });

  it('cannot be changed on an archived project', async () => {
    await answer(orchestrator, 'update_project', { key: 'BIL', archived: true });

    for (const color of ['red', null]) {
      expect(await refusal(orchestrator, 'update_project', { key: 'BIL', color })).toContain(
        'Unarchive it first',
      );
    }
    expect(await listed()).toEqual([{ ...billing, archived: true }]);
  });

  it('cannot be set by a worker', async () => {
    const create = { name: 'Web', keyPrefix: 'WEB', color: 'red' };

    for (const [tool, input] of [
      ['create_project', create],
      ['update_project', { key: 'BIL', color: 'red' }],
    ] as const) {
      expect(await refusal(worker, tool, input)).toContain('Ask the orchestrator');
    }
    expect(await listed()).toEqual([billing]);
  });

  it('has its valid values in the tool descriptions', async () => {
    const { tools } = await orchestrator.listTools();

    for (const name of ['create_project', 'update_project']) {
      const schema = tools.find((tool) => tool.name === name)?.inputSchema;
      expect(JSON.stringify(schema)).toContain('violet');
      expect(JSON.stringify(schema)).toContain('#38bdf8');
    }
  });
});
