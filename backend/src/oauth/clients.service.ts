import { Inject, Injectable, Logger } from '@nestjs/common';
import { OAuthError, OAuthErrorCode } from '@modelcontextprotocol/server';
import { desc, eq, notInArray } from 'drizzle-orm';
import { DomainError } from '../common/errors.js';
import { createSecret } from '../common/secrets.js';
import { DATABASE, type Database } from '../database/database.module.js';
import { fetchDocument, isDocumentUrl } from './clientDocument.js';
import { clientDocumentSchema } from './oauth.api.dto.js';
import type { RegisterClientDto } from './oauth.dto.js';
import { oauthClients } from './oauth.schema.js';
import { isSafeRedirectUri } from './redirectUri.js';

// Anything on this computer can register, so only the newest are kept.
const MAX_REGISTERED = 200;
const MAX_CACHED = 50;
const DEFAULT_CACHE_SECONDS = 5 * 60;
const MAX_CACHE_SECONDS = 24 * 60 * 60;

export interface OAuthClient {
  id: string;
  name: string;
  redirectUris: string[];
  /** Where its metadata document is, or `null` if it registered itself. */
  host: string | null;
}

/** Injection token for how a metadata document is fetched. Tests replace it. */
export const FETCH_DOCUMENT = Symbol('FETCH_DOCUMENT');

/** The programs that ask to connect: who they say they are and where their codes may go. */
@Injectable()
export class ClientsService {
  private readonly logger = new Logger(ClientsService.name);
  private readonly cache = new Map<string, { client: OAuthClient; expiresAt: number }>();

  constructor(
    @Inject(DATABASE) private readonly database: Database,
    @Inject(FETCH_DOCUMENT) private readonly fetchClientDocument: typeof fetchDocument,
  ) {}

  async find(clientId: string): Promise<OAuthClient> {
    return isDocumentUrl(clientId) ? this.findByDocument(clientId) : this.findRegistered(clientId);
  }

  /** Dynamic Client Registration, for clients without a metadata document. */
  register(input: RegisterClientDto): OAuthClient {
    if (!input.redirect_uris.every(isSafeRedirectUri)) {
      throw new OAuthError(
        OAuthErrorCode.InvalidRedirectUri,
        'Use only https or loopback http addresses as redirect_uris.',
      );
    }

    const client = {
      id: createSecret('client_'),
      name: input.client_name?.trim() || 'Unnamed client',
      redirectUris: input.redirect_uris,
    };
    this.database
      .insert(oauthClients)
      .values({ ...client, createdAt: new Date().toISOString() })
      .run();
    this.dropOldest();

    return { ...client, host: null };
  }

  private findRegistered(clientId: string): OAuthClient {
    const row = this.database
      .select()
      .from(oauthClients)
      .where(eq(oauthClients.id, clientId))
      .get();
    if (!row) {
      throw new DomainError(
        'invalid',
        'Taskora does not know this client. Clear its sign-in for Taskora and connect again.',
      );
    }

    return { id: row.id, name: row.name, redirectUris: row.redirectUris, host: null };
  }

  private async findByDocument(url: string): Promise<OAuthClient> {
    const cached = this.cache.get(url);
    if (cached && cached.expiresAt > Date.now()) return cached.client;

    try {
      const { text, cacheControl } = await this.fetchClientDocument(url);
      const document = clientDocumentSchema.parse(JSON.parse(text));
      if (document.client_id !== url) throw new Error('It is the document of another client.');

      const client = {
        id: url,
        name: document.client_name,
        redirectUris: document.redirect_uris,
        host: new URL(url).host,
      };
      if (this.cache.size >= MAX_CACHED) this.cache.clear();
      this.cache.set(url, {
        client,
        expiresAt: Date.now() + readCacheSeconds(cacheControl) * 1000,
      });

      return client;
    } catch (error) {
      // The reason stays in the log: the page must not tell what an address answered.
      this.logger.warn(`Could not use the client document ${url}: ${String(error)}`);
      throw new DomainError(
        'invalid',
        `The client's details could not be loaded from ${url}. Check the internet connection and try again.`,
      );
    }
  }

  private dropOldest(): void {
    const newest = this.database
      .select({ id: oauthClients.id })
      .from(oauthClients)
      .orderBy(desc(oauthClients.createdAt))
      .limit(MAX_REGISTERED);
    this.database.delete(oauthClients).where(notInArray(oauthClients.id, newest)).run();
  }
}

function readCacheSeconds(cacheControl: string): number {
  if (/\bno-(store|cache)\b/i.test(cacheControl)) return 0;
  const maxAge = /\bmax-age=(\d+)/i.exec(cacheControl)?.[1];

  return maxAge ? Math.min(Number(maxAge), MAX_CACHE_SECONDS) : DEFAULT_CACHE_SECONDS;
}
