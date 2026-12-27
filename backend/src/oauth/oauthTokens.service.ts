import { Inject, Injectable } from '@nestjs/common';
import { OAuthError, OAuthErrorCode } from '@modelcontextprotocol/server';
import { and, eq, gt, lt, or } from 'drizzle-orm';
import type { Actor } from '../common/actor.js';
import { createSecret, hashSecret } from '../common/secrets.js';
import { DATABASE, type Database } from '../database/database.module.js';
import { TokensService } from '../tokens/tokens.service.js';
import { AuthorizationService } from './authorization.service.js';
import type { RevokeDto, TokenRequestDto, TokenResponseDto } from './oauth.dto.js';
import { oauthTokens } from './oauth.schema.js';
import { requireOwnResource } from './resource.js';

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

export const ACCESS_LIFETIME_MS = 60 * MINUTE_MS;
/** How long an unused connection lasts. */
export const CONNECTION_LIFETIME_MS = 90 * DAY_MS;
/**
 * Two sessions of an agent can share a sign-in and refresh it at once, and an answer can get lost.
 * So a refresh token still works for this long after its first use.
 */
export const REFRESH_GRACE_MS = MINUTE_MS;
const REFRESHED_KEPT_MS = 7 * DAY_MS;

/**
 * The short-lived tokens of agents that signed in. Role, projects and name are not in here but in
 * the connection, which `TokensService` keeps like any token.
 */
@Injectable()
export class OAuthTokensService {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    private readonly tokensService: TokensService,
    private readonly authorizationService: AuthorizationService,
  ) {}

  /** Tokens in exchange for a code the user approved, or for a refresh token. */
  exchange(request: TokenRequestDto, baseUrl: string): TokenResponseDto {
    requireOwnResource(request.resource, baseUrl);
    if (request.grant_type === 'refresh_token') {
      return this.refresh(request.refresh_token, request.client_id);
    }

    return this.issue(this.authorizationService.redeem(request), request.client_id);
  }

  /** The first tokens of a connection, or the next ones. */
  private issue(connectionId: number, clientId: string): TokenResponseDto {
    const now = Date.now();
    const accessToken = createSecret('tac_');
    const refreshToken = createSecret('trf_');
    this.database
      .insert(oauthTokens)
      .values({
        connectionId,
        clientId,
        accessHash: hashSecret(accessToken),
        accessExpiresAt: new Date(now + ACCESS_LIFETIME_MS).toISOString(),
        refreshHash: hashSecret(refreshToken),
      })
      .run();
    this.tokensService.extendConnection(connectionId, new Date(now + CONNECTION_LIFETIME_MS));
    this.dropOld(now);

    return {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: ACCESS_LIFETIME_MS / 1000,
      refresh_token: refreshToken,
    };
  }

  /** New tokens for a refresh token, which is used up by it. */
  private refresh(refreshToken: string, clientId: string): TokenResponseDto {
    const row = this.database
      .select()
      .from(oauthTokens)
      .where(
        and(
          eq(oauthTokens.refreshHash, hashSecret(refreshToken)),
          eq(oauthTokens.clientId, clientId),
        ),
      )
      .get();
    if (!row || !this.tokensService.findActor(row.connectionId)) throw invalidRefreshToken();

    if (row.refreshedAt === null) {
      this.database
        .update(oauthTokens)
        .set({ refreshedAt: new Date().toISOString() })
        .where(eq(oauthTokens.id, row.id))
        .run();
    } else if (Date.parse(row.refreshedAt) + REFRESH_GRACE_MS <= Date.now()) {
      // Two have the token, so one of them stole it.
      this.tokensService.endConnection(row.connectionId);
      throw invalidRefreshToken();
    }

    return this.issue(row.connectionId, clientId);
  }

  /**
   * The actor for a valid access token, otherwise `null`. Every token in the table was issued for
   * this server's MCP endpoint, so being found is also the check of its audience.
   */
  authenticate(accessToken: string): Actor | null {
    const row = this.database
      .select({ connectionId: oauthTokens.connectionId })
      .from(oauthTokens)
      .where(
        and(
          eq(oauthTokens.accessHash, hashSecret(accessToken)),
          gt(oauthTokens.accessExpiresAt, new Date().toISOString()),
        ),
      )
      .get();

    return row ? this.tokensService.findActor(row.connectionId) : null;
  }

  /** For an agent that signs out. Either of its tokens ends the connection; others do nothing. */
  revoke({ token, client_id: clientId }: RevokeDto): void {
    const hash = hashSecret(token);
    const row = this.database
      .select({ connectionId: oauthTokens.connectionId })
      .from(oauthTokens)
      .where(
        and(
          eq(oauthTokens.clientId, clientId),
          or(eq(oauthTokens.accessHash, hash), eq(oauthTokens.refreshHash, hash)),
        ),
      )
      .get();
    if (row) this.tokensService.endConnection(row.connectionId);
  }

  private dropOld(now: number): void {
    this.database
      .delete(oauthTokens)
      .where(lt(oauthTokens.refreshedAt, new Date(now - REFRESHED_KEPT_MS).toISOString()))
      .run();
  }
}

function invalidRefreshToken(): OAuthError {
  return new OAuthError(
    OAuthErrorCode.InvalidGrant,
    'The refresh token is wrong, used, expired or revoked. Sign in again.',
  );
}
