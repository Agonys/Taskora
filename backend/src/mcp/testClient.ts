import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect } from 'vitest';

// An agent's view of the MCP endpoint, for tests.

export async function connect(url: URL, secret: string): Promise<Client> {
  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(
    new StreamableHTTPClientTransport(url, {
      requestInit: { headers: { Authorization: `Bearer ${secret}` } },
    }),
  );

  return client;
}

export async function call(client: Client, name: string, input: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: input });
  const [content] = result.content;
  if (content?.type !== 'text') throw new Error(`${name} answered no text.`);

  return { text: content.text, isError: result.isError ?? false };
}

export async function answer(client: Client, name: string, input: Record<string, unknown> = {}) {
  const { text, isError } = await call(client, name, input);
  if (isError) throw new Error(`${name} failed: ${text}`);

  return text;
}

export async function json(client: Client, name: string, input: Record<string, unknown> = {}) {
  return JSON.parse(await answer(client, name, input)) as unknown;
}

export async function refusal(client: Client, name: string, input: Record<string, unknown> = {}) {
  const { text, isError } = await call(client, name, input);
  expect(isError).toBe(true);

  return text;
}
