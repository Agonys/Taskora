import type { LookupAddress } from 'node:dns';
import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DATABASE, type Database } from '../database/database.module.js';
import { startNewInstall, type NewInstall } from '../testApp.js';
import { fetchDocument, isDocumentUrl, isPublicAddress, lookupPublic } from './clientDocument.js';
import { ClientsService } from './clients.service.js';

const CLIENT_URL = 'https://client.example/oauth/metadata';
const DOCUMENT = {
  client_id: CLIENT_URL,
  client_name: 'Claude Code',
  redirect_uris: ['http://localhost/callback'],
  token_endpoint_auth_method: 'none',
};

let test: NewInstall;

beforeEach(async () => {
  test = await startNewInstall();
});

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  await test.close();
});

/** The service with an internet that holds one document. */
function withDocument(document: unknown, cacheControl = '') {
  const fetch = vi.fn(() => Promise.resolve({ text: JSON.stringify(document), cacheControl }));
  const service = new ClientsService(test.app.get<Database>(DATABASE), fetch);
  vi.spyOn(Logger.prototype, 'warn').mockReturnValue();

  return { service, fetch };
}

describe('a client with a metadata document', () => {
  it('is known by its document', async () => {
    const { service } = withDocument(DOCUMENT);

    expect(await service.find(CLIENT_URL)).toEqual({
      id: CLIENT_URL,
      name: 'Claude Code',
      redirectUris: ['http://localhost/callback'],
      host: 'client.example',
    });
  });

  it.each([
    ['of another client', { ...DOCUMENT, client_id: 'https://client.example/other' }],
    ['without a name', { ...DOCUMENT, client_name: undefined }],
    ['without addresses', { ...DOCUMENT, redirect_uris: [] }],
    ['that wants to prove itself', { ...DOCUMENT, token_endpoint_auth_method: 'private_key_jwt' }],
  ])('is refused with a document %s', async (_case, document) => {
    await expect(withDocument(document).service.find(CLIENT_URL)).rejects.toThrow('could not be');
  });

  it('is fetched again only as often as its website asks', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { service, fetch } = withDocument(DOCUMENT, 'public, max-age=60');

    await service.find(CLIENT_URL);
    vi.advanceTimersByTime(59_000);
    await service.find(CLIENT_URL);
    expect(fetch).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1000);
    await service.find(CLIENT_URL);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

describe('fetching a document', () => {
  it.each([
    'http://client.example/metadata',
    'https://client.example/',
    'https://client.example/a/../metadata',
    'https://client.example/metadata#x',
    'https://user:password@client.example/metadata',
    'https://client.example:8443/metadata',
    'https://127.0.0.1/metadata',
    'https://2130706433/metadata',
    'https://[::1]/metadata',
    'file:///etc/passwd',
  ])('is not tried for %s', (url) => {
    expect(isDocumentUrl(url)).toBe(false);
  });

  it.each([
    '127.0.0.1',
    '10.0.0.1',
    '172.17.0.1',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '224.0.0.1',
    '::1',
    '::',
    'fe80::1',
    'fd00::1',
    '::ffff:127.0.0.1',
    '64:ff9b::7f00:1',
    '2002:7f00:1::',
  ])('never reaches %s', (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });

  it.each(['1.1.1.1', '2606:4700::1111'])('can reach %s', (address) => {
    expect(isPublicAddress(address)).toBe(true);
  });

  it('refuses a name that leads to this computer, when it connects', async () => {
    const lookup = (all: boolean) =>
      new Promise<string | LookupAddress[]>((resolve, reject) => {
        lookupPublic('localhost', { all }, (error, address) => {
          if (error) reject(error);
          else resolve(address);
        });
      });

    await expect(lookup(true)).rejects.toThrow('not on the internet');
    await expect(lookup(false)).rejects.toThrow('not on the internet');
    await expect(fetchDocument('https://localhost/metadata')).rejects.toThrow(
      'not on the internet',
    );
  });
});
