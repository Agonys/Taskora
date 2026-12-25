import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { and, eq, gt, lte, ne } from 'drizzle-orm';
import type { Actor } from '../common/actor.js';
import { createSecret, hashSecret } from '../common/secrets.js';
import { DATABASE, type Database } from '../database/database.module.js';
import type { ChangePasswordDto, LoginDto, UserDto } from '../users/users.dto.js';
import { UsersService } from '../users/users.service.js';
import { sessions } from './auth.schema.js';

export const SESSION_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

export interface NewSession {
  /** Goes into the cookie; only its hash is stored. */
  secret: string;
  user: UserDto;
}

/** The web page's sessions. Agents use tokens instead. */
@Injectable()
export class AuthService {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    private readonly usersService: UsersService,
  ) {}

  async logIn(input: LoginDto): Promise<NewSession> {
    const actor = await this.usersService.logIn(input);
    if (!actor) throw new UnauthorizedException('The name or password is wrong.');

    const now = Date.now();
    const secret = createSecret();
    this.database
      .delete(sessions)
      .where(lte(sessions.expiresAt, new Date(now).toISOString()))
      .run();
    this.database
      .insert(sessions)
      .values({
        userId: actor.userId,
        secretHash: hashSecret(secret),
        createdAt: new Date(now).toISOString(),
        expiresAt: new Date(now + SESSION_LIFETIME_MS).toISOString(),
      })
      .run();

    return { secret, user: this.usersService.get(actor) };
  }

  /** The actor for a session that is still valid, otherwise `null`. */
  authenticate(secret: string): Actor | null {
    const session = this.database
      .select({ userId: sessions.userId })
      .from(sessions)
      .where(
        and(
          eq(sessions.secretHash, hashSecret(secret)),
          gt(sessions.expiresAt, new Date().toISOString()),
        ),
      )
      .get();

    return session ? this.usersService.findActor(session.userId) : null;
  }

  logOut(secret: string): void {
    this.database
      .delete(sessions)
      .where(eq(sessions.secretHash, hashSecret(secret)))
      .run();
  }

  /** Also logs out everywhere else, in case the old password was known to someone. */
  async changePassword(actor: Actor, secret: string, input: ChangePasswordDto): Promise<void> {
    await this.usersService.changePassword(actor, input);
    this.database
      .delete(sessions)
      .where(and(eq(sessions.userId, actor.userId), ne(sessions.secretHash, hashSecret(secret))))
      .run();
  }
}
