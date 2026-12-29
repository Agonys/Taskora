import type { Client } from '@modelcontextprotocol/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ProjectsService } from '../projects/projects.service.js';
import { ALL_PROJECTS, startTestApp, type TestApp } from '../testApp.js';
import { TokensService } from '../tokens/tokens.service.js';
import { answer, connect, json, refusal } from './testClient.js';

let test: TestApp;
let orchestrator: Client;

beforeEach(async () => {
  test = await startTestApp();
  await test.app.listen(0, '127.0.0.1');
  const { secret } = test.app.get(TokensService).create(test.user, {
    name: 'orchestrator',
    role: 'orchestrator',
    projectAccess: ALL_PROJECTS,
  });
  orchestrator = await connect(new URL('/mcp', await test.app.getUrl()), secret);
  test.app.get(ProjectsService).create(test.user, { name: 'Billing', keyPrefix: 'BIL' });
});

afterEach(async () => {
  await orchestrator.close();
  await test.close();
});

const create = (release?: string) =>
  answer(orchestrator, 'create_ticket', { project: 'BIL', title: 'x', release });

const update = (changes: object) =>
  answer(orchestrator, 'update_ticket', { key: 'BIL-1', ...changes });

const read = () => json(orchestrator, 'get_ticket', { key: 'BIL-1', history: true });

const list = (release?: string) =>
  json(orchestrator, 'list_tickets', { project: 'BIL', release, sort: 'key' });

describe('release', () => {
  it('is empty by default, and is set and cleared without a version', async () => {
    await create();
    expect(await read()).toMatchObject({ release: null });

    await update({ release: ' 0.95.0 ' });
    expect(await read()).toMatchObject({ release: '0.95.0', version: 1 });

    await update({ status: 'Ready to Deploy' });
    expect(await read()).toMatchObject({ release: '0.95.0' });

    await update({ release: null });
    const cleared = await read();
    expect(cleared).toMatchObject({ release: null });
    expect(cleared).toHaveProperty(
      'history',
      expect.arrayContaining([
        expect.objectContaining({ field: 'release', oldValue: null, newValue: '0.95.0' }),
        expect.objectContaining({ field: 'release', oldValue: '0.95.0', newValue: null }),
      ]),
    );
  });

  it('filters the list by the whole value in any case', async () => {
    for (const release of ['1.0.0-RC1', '1.0.0', undefined, 'null']) await create(release);

    expect(await list('1.0.0-rc1')).toMatchObject({
      tickets: [{ key: 'BIL-1', release: '1.0.0-RC1' }],
    });
    expect(await list(' 1.0.0 ')).toMatchObject({ tickets: [{ key: 'BIL-2' }] });
    expect(await list('1.0')).toEqual({ tickets: [] });
    expect(await list('null')).toMatchObject({ tickets: [{ key: 'BIL-4' }] });
    expect(await list()).not.toHaveProperty('tickets.2.release');
  });

  it('refuses to filter by an empty release', async () => {
    await create();

    expect(await refusal(orchestrator, 'list_tickets', { project: 'BIL', release: ' ' })).toContain(
      'release',
    );
  });
});
