import { Injectable } from '@nestjs/common';
import type { Actor } from '../common/actor.js';
import { createSecret } from '../common/secrets.js';

export const FILE_TOKEN_MINUTES = 10;

interface Grant {
  ticketKey: string;
  expiresAt: number;
  authenticate: () => Actor | null;
}

/**
 * Short-lived tokens for one ticket's files, safe enough to show in an agent's transcript. They are
 * kept in memory only, so a restart ends them too.
 */
@Injectable()
export class FileTokensService {
  private readonly grants = new Map<string, Grant>();

  /**
   * `authenticate` is how the asking connection was let in. It runs again on every use, so the token
   * can never do more than that connection may at that moment.
   */
  create(ticketKey: string, authenticate: Grant['authenticate']): string {
    this.dropExpired();
    const secret = createSecret('tfl_');
    const expiresAt = Date.now() + FILE_TOKEN_MINUTES * 60_000;
    this.grants.set(secret, { ticketKey: ticketKey.toUpperCase(), expiresAt, authenticate });

    return secret;
  }

  /** The actor behind a token that is valid for this ticket, otherwise `null`. */
  authenticate(secret: string, ticketKey: string): Actor | null {
    const grant = this.grants.get(secret);
    if (!grant || grant.expiresAt <= Date.now()) return null;
    if (grant.ticketKey !== ticketKey.toUpperCase()) return null;

    return grant.authenticate();
  }

  private dropExpired(): void {
    for (const [secret, { expiresAt }] of this.grants) {
      if (expiresAt <= Date.now()) this.grants.delete(secret);
    }
  }
}
