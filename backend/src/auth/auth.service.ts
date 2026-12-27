import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { and, eq, gt, lte, ne } from 'drizzle-orm';
import type { Actor } from '../common/actor.js';
import { createSecret, hashSecret } from '../common/secrets.js';
import { DATABASE, type Database } from '../database/database.module.js';
import type { ChangePasswordDto, LoginDto, SetupDto, UserDto } from '../users/users.dto.js';
import { UsersService } from '../users/users.service.js';
import { sessions } from './auth.schema.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** How long a session lasts after it was last renewed. */
export const SESSION_LIFETIME_MS = 30 * DAY_MS;
// Use renews a session at most this often, so that not every request writes to the database.
const SESSION_RENEWAL_INTERVAL_MS = DAY_MS;

export interface NewSession {
  /** Goes into the cookie; only its hash is stored. */
  secret: string;
  user: UserDto;
}

export interface Authentication {
  actor: Actor;
  /** The session was extended, so the cookie has to be sent again. */
  renewed: boolean;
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

    return this.startSession(actor);
  }

  /** Sets the first password and logs in with it. */
  async setUp(input: SetupDto): Promise<NewSession> {
    return this.startSession(await this.usersService.setUp(input));
  }

  private startSession(actor: Actor): NewSession {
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

  /** The actor for a session that is still valid, otherwise `null`. Using a session extends it. */
  authenticate(secret: string): Authentication | null {
    const now = Date.now();
    const session = this.database
      .select({ id: sessions.id, userId: sessions.userId, expiresAt: sessions.expiresAt })
      .from(sessions)
      .where(
        and(
          eq(sessions.secretHash, hashSecret(secret)),
          gt(sessions.expiresAt, new Date(now).toISOString()),
        ),
      )
      .get();
    if (!session) return null;

    const actor = this.usersService.findActor(session.userId);
    if (!actor) return null;

    const sinceRenewal = SESSION_LIFETIME_MS - (Date.parse(session.expiresAt) - now);
    const renewed = sinceRenewal >= SESSION_RENEWAL_INTERVAL_MS;
    if (renewed) this.renew(session.id, now);

    return { actor, renewed };
  }

  /** Logs out everywhere. See `UsersService.resetPassword` for who may call it. */
  async resetPassword(newPassword: string): Promise<UserDto> {
    const user = await this.usersService.resetPassword(newPassword);
    this.database.delete(sessions).where(eq(sessions.userId, user.id)).run();

    return user;
  }

  private renew(sessionId: number, now: number): void {
    this.database
      .update(sessions)
      .set({ expiresAt: new Date(now + SESSION_LIFETIME_MS).toISOString() })
      .where(eq(sessions.id, sessionId))
      .run();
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
