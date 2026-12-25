import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { type Actor, requireUser, TOKEN_ROLES } from '../common/actor.js';
import { DomainError } from '../common/errors.js';
import { createSecret, hashSecret } from '../common/secrets.js';
import { requireOneOf, requireText } from '../common/validation.js';
import { DATABASE, type Database } from '../database/database.module.js';
import type { CreatedTokenDto, CreateTokenDto, TokenDto } from './tokens.dto.js';
import { tokens } from './tokens.schema.js';

@Injectable()
export class TokensService {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  create(actor: Actor, input: CreateTokenDto): CreatedTokenDto {
    requireUser(actor);

    const secret = createSecret('tsk_');
    const row = this.database
      .insert(tokens)
      .values({
        userId: actor.userId,
        name: requireText(input.name, 'name'),
        role: requireOneOf(input.role, TOKEN_ROLES, 'role'),
        tokenHash: hashSecret(secret),
        createdAt: new Date().toISOString(),
      })
      .returning()
      .get();

    return { ...toDto(row), secret };
  }

  list(actor: Actor): TokenDto[] {
    requireUser(actor);

    return this.database
      .select()
      .from(tokens)
      .where(eq(tokens.userId, actor.userId))
      .orderBy(asc(tokens.id))
      .all()
      .map(toDto);
  }

  revoke(actor: Actor, tokenId: number): void {
    requireUser(actor);

    const result = this.database
      .update(tokens)
      .set({ revokedAt: new Date().toISOString() })
      .where(and(eq(tokens.id, tokenId), eq(tokens.userId, actor.userId), isNull(tokens.revokedAt)))
      .run();
    if (!result.changes) {
      throw new DomainError('not_found', 'There is no active token with this id.');
    }
  }

  /** The actor for a valid token, otherwise `null`. */
  authenticate(secret: string): Actor | null {
    const row = this.database
      .select()
      .from(tokens)
      .where(and(eq(tokens.tokenHash, hashSecret(secret)), isNull(tokens.revokedAt)))
      .get();
    if (!row) return null;

    return { userId: row.userId, tokenId: row.id, role: row.role, name: row.name };
  }
}

function toDto(row: typeof tokens.$inferSelect): TokenDto {
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    createdAt: row.createdAt,
    revokedAt: row.revokedAt,
  };
}
