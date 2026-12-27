import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TokensService } from '../tokens/tokens.service.js';
import { ALL_PROJECTS, logInToApp, startTestApp, type TestApp } from '../testApp.js';

const TOO_LARGE =
  'The request is too large: the limit is 100 KB for the whole request. ' +
  'Shorten the text, or split it into several comments.';

const longText = 'x'.repeat(100 * 1024);

let test: TestApp;

beforeEach(async () => {
  test = await startTestApp();
});

afterEach(async () => {
  await test.close();
});

describe('a request over the size limit', () => {
  it('is refused by the API with the limit', async () => {
    const agent = await logInToApp(test.app);

    await agent
      .post('/api/projects')
      .send({ name: longText, keyPrefix: 'BIL' })
      .expect(413, { statusCode: 413, message: TOO_LARGE });
  });

  it('reaches an MCP client with the limit', async () => {
    await test.app.listen(0, '127.0.0.1');
    const url = new URL('/mcp', await test.app.getUrl());
    const tokens = test.app.get(TokensService);
    const { secret } = tokens.create(test.user, {
      name: 'agent',
      role: 'worker',
      projectAccess: ALL_PROJECTS,
    });
    const client = new Client({ name: 'test', version: '1.0.0' });
    await client.connect(
      new StreamableHTTPClientTransport(url, {
        requestInit: { headers: { Authorization: `Bearer ${secret}` } },
      }),
    );

    const call = client.callTool({
      name: 'add_comment',
      arguments: { ticket: 'BIL-1', body: longText },
    });

    await expect(call).rejects.toThrow(TOO_LARGE);
    await client.close();
  });
});
