import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { OAuthError, OAuthErrorCode } from '@modelcontextprotocol/server';
import { type Actor, requireUser } from '../common/actor.js';
import { DomainError } from '../common/errors.js';
import { createSecret, hashSecret } from '../common/secrets.js';
import { TokensService } from '../tokens/tokens.service.js';
import { ClientsService, type OAuthClient } from './clients.service.js';
import { type AuthorizationRequest, authorizationRequestSchema } from './oauth.api.dto.js';
import type {
  ApproveConnectionDto,
  ApprovedConnectionDto,
  ConnectionRequestDto,
  TokenRequestDto,
} from './oauth.dto.js';
import { isRegistered, isSafeRedirectUri } from './redirectUri.js';
import { requireOwnResource } from './resource.js';

const CODE_LIFETIME_MS = 5 * 60_000;

interface IssuedCode {
  connectionId: number;
  clientId: string;
  redirectUri: string;
  challenge: string;
  expiresAt: number;
  isUsed: boolean;
}

type CodeExchange = Extract<TokenRequestDto, { grant_type: 'authorization_code' }>;

/**
 * The step where the user decides. Nothing is remembered between showing a request and approving
 * it: the page sends the client's query string both times, and it is checked both times.
 */
@Injectable()
export class AuthorizationService {
  /** By their hash. In memory only: after a restart the client just starts over. */
  private readonly codes = new Map<string, IssuedCode>();

  constructor(
    private readonly clientsService: ClientsService,
    private readonly tokensService: TokensService,
  ) {}

  async describe(actor: Actor, query: string, baseUrl: string): Promise<ConnectionRequestDto> {
    requireUser(actor);
    const { request, client } = await this.check(query, baseUrl);

    return {
      clientName: client.name,
      clientHost: client.host,
      redirectHost: new URL(request.redirect_uri).host,
      refusalUrl: answerUrl(request, baseUrl, { error: OAuthErrorCode.AccessDenied }),
    };
  }

  async approve(
    actor: Actor,
    { request: query, ...input }: ApproveConnectionDto,
    baseUrl: string,
  ): Promise<ApprovedConnectionDto> {
    requireUser(actor);
    const { request, client } = await this.check(query, baseUrl);

    const expiresAt = Date.now() + CODE_LIFETIME_MS;
    // It lasts only as long as the code, until the client has exchanged that for tokens.
    const connection = this.tokensService.createConnection(actor, input, new Date(expiresAt));
    const code = createSecret();
    this.dropExpired();
    this.codes.set(hashSecret(code), {
      connectionId: connection.id,
      clientId: client.id,
      redirectUri: request.redirect_uri,
      challenge: request.code_challenge,
      expiresAt,
      isUsed: false,
    });

    return { redirectUrl: answerUrl(request, baseUrl, { code }) };
  }

  /** The connection that a code was issued for. Works once, and only for who asked for the code. */
  redeem(input: CodeExchange): number {
    const issued = this.codes.get(hashSecret(input.code));
    if (!issued || issued.expiresAt <= Date.now()) throw invalidCode();

    if (issued.isUsed) {
      // Two have the code, so one of them stole it, and maybe that one came first.
      this.tokensService.endConnection(issued.connectionId);
      throw invalidCode();
    }

    issued.isUsed = true;
    const isSameClient =
      issued.clientId === input.client_id && issued.redirectUri === input.redirect_uri;
    if (!isSameClient || issued.challenge !== challengeOf(input.code_verifier)) throw invalidCode();

    return issued.connectionId;
  }

  private async check(
    query: string,
    baseUrl: string,
  ): Promise<{ request: AuthorizationRequest; client: OAuthClient }> {
    const request = parseRequest(query);
    const client = await this.clientsService.find(request.client_id);
    const uri = request.redirect_uri;
    if (!isSafeRedirectUri(uri) || !isRegistered(uri, client.redirectUris)) {
      throw new DomainError('invalid', `${client.name} did not register the address ${uri}.`);
    }
    try {
      requireOwnResource(request.resource, baseUrl);
    } catch (error) {
      throw new DomainError('invalid', error instanceof Error ? error.message : String(error));
    }

    return { request, client };
  }

  private dropExpired(): void {
    for (const [hash, { expiresAt }] of this.codes) {
      if (expiresAt <= Date.now()) this.codes.delete(hash);
    }
  }
}

function parseRequest(query: string): AuthorizationRequest {
  const parameters = new URLSearchParams(query);
  // A parameter given twice could be read one way here and another way elsewhere.
  const isAmbiguous = new Set(parameters.keys()).size !== parameters.size;
  const parsed = authorizationRequestSchema.safeParse(Object.fromEntries(parameters));
  if (isAmbiguous || !parsed.success) {
    throw new DomainError(
      'invalid',
      'This sign-in link is incomplete or not supported. Start again from the agent.',
    );
  }

  return parsed.data;
}

function challengeOf(verifier: string): string {
  return createHash('sha256').update(verifier).digest('base64url');
}

/** The client's own address with the answer, and with `iss`, so it knows which server gave it. */
function answerUrl(
  { redirect_uri, state }: AuthorizationRequest,
  baseUrl: string,
  answer: Record<string, string>,
): string {
  const url = new URL(redirect_uri);
  const parameters = { ...answer, ...(state === undefined ? {} : { state }), iss: baseUrl };
  for (const [name, value] of Object.entries(parameters)) url.searchParams.set(name, value);

  return url.href;
}

function invalidCode(): OAuthError {
  return new OAuthError(OAuthErrorCode.InvalidGrant, 'The code is wrong, used or expired.');
}
