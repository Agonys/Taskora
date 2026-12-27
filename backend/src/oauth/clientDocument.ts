import { lookup } from 'node:dns';
import type { IncomingMessage } from 'node:http';
import { get } from 'node:https';
import { isIP, type LookupFunction } from 'node:net';
import ipaddr from 'ipaddr.js';

// A stranger chooses the address that is fetched here. So that it can't be used to reach into this
// computer or its network, only public addresses are connected to, and redirects aren't followed.

const TIMEOUT_MS = 5000;
const MAX_BYTES = 16 * 1024;

export interface FetchedDocument {
  text: string;
  cacheControl: string;
}

/** Whether a client id is the address of the client's metadata document. */
export function isDocumentUrl(clientId: string): boolean {
  const url = URL.parse(clientId);

  return (
    url?.protocol === 'https:' &&
    // Written in its plain form: no `..`, upper case host or anything else that is read two ways.
    url.href === clientId &&
    url.pathname !== '/' &&
    !clientId.includes('#') &&
    !url.username &&
    !url.password &&
    !url.port &&
    // An IPv6 address is in brackets. `lookupPublic` never sees either kind.
    !url.hostname.startsWith('[') &&
    !isIP(url.hostname)
  );
}

export async function fetchDocument(url: string): Promise<FetchedDocument> {
  const response = await new Promise<IncomingMessage>((resolve, reject) => {
    const options = {
      // Its own connection, never one that was opened without the check.
      agent: false,
      lookup: lookupPublic,
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    };
    get(url, options, resolve).on('error', reject);
  });
  if (response.statusCode !== 200) {
    response.destroy();
    throw new Error(`It answered ${response.statusCode ?? 'nothing'}.`);
  }

  return {
    text: await readText(response),
    cacheControl: response.headers['cache-control'] ?? '',
  };
}

async function readText(response: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of response as AsyncIterable<Buffer>) {
    size += chunk.length;
    // Leaving the loop also closes the connection.
    if (size > MAX_BYTES) throw new Error('It is too large.');
    chunks.push(chunk);
  }

  return Buffer.concat(chunks).toString('utf8');
}

/**
 * Resolves a name for the connection itself, so that what is checked is what is connected to. A
 * check beforehand could be answered with another address than the connection gets.
 */
export const lookupPublic: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, options, (error, address, family) => {
    const addresses = typeof address === 'string' ? [address] : address;
    const isPublic =
      !error &&
      addresses.every((found) =>
        isPublicAddress(typeof found === 'string' ? found : found.address),
      );
    callback(error ?? (isPublic ? null : new Error('It is not on the internet.')), address, family);
  });
};

/** `unicast` is what is left after all private, local and otherwise reserved ranges. */
export function isPublicAddress(address: string): boolean {
  // `process` turns an IPv4 address written as IPv6 back into IPv4.
  return ipaddr.isValid(address) && ipaddr.process(address).range() === 'unicast';
}
