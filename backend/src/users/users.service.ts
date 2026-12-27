import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { type Actor, requireUser } from '../common/actor.js';
import { DomainError } from '../common/errors.js';
import { DATABASE, type Database } from '../database/database.module.js';
import { hashPassword, verifyPassword } from './passwords.js';
import type { ChangePasswordDto, LoginDto, SetupDto, SetupStateDto, UserDto } from './users.dto.js';
import { users } from './users.schema.js';

/** Injection token for the configured login name of the default user. */
export const DEFAULT_USER_NAME = Symbol('DEFAULT_USER_NAME');

@Injectable()
export class UsersService {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    @Inject(DEFAULT_USER_NAME) private readonly defaultUserName: string,
  ) {}

  getSetupState(): SetupStateDto {
    return { needed: !this.hasUser(), userName: this.defaultUserName };
  }

  /** Creates the default user with the password chosen on the first visit. Works only once. */
  async setUp({ password }: SetupDto): Promise<Actor> {
    if (!password) throw new DomainError('invalid', 'Give a password.');

    // Checked first, so that later calls don't cost a password hash.
    const actor = this.hasUser() ? null : await this.insertFirstUser(password);
    if (!actor) {
      throw new DomainError('conflict', 'A password is already set. Reload the page to log in.');
    }

    return actor;
  }

  /** The actor for a correct name and password, otherwise `null`. */
  async logIn({ name, password }: LoginDto): Promise<Actor | null> {
    const user = this.database.select().from(users).where(eq(users.name, name)).get();
    if (!user || !(await verifyPassword(password, user.passwordHash))) return null;

    return { userId: user.id, tokenId: null, role: 'user', name: user.name, projectAccess: 'all' };
  }

  /** The actor for an already logged-in user. */
  findActor(userId: number): Actor | null {
    const user = this.database.select().from(users).where(eq(users.id, userId)).get();
    if (!user) return null;

    return { userId: user.id, tokenId: null, role: 'user', name: user.name, projectAccess: 'all' };
  }

  get(actor: Actor): UserDto {
    const user = this.findRow(actor.userId);

    return { id: user.id, name: user.name };
  }

  async changePassword(actor: Actor, input: ChangePasswordDto): Promise<void> {
    requireUser(actor);

    const user = this.findRow(actor.userId);
    if (!(await verifyPassword(input.currentPassword, user.passwordHash))) {
      throw new DomainError('invalid', 'The current password is wrong.');
    }
    if (!input.newPassword) throw new DomainError('invalid', 'Give a new password.');

    this.database
      .update(users)
      .set({ passwordHash: await hashPassword(input.newPassword) })
      .where(eq(users.id, user.id))
      .run();
  }

  /**
   * For a forgotten password, so it asks for no old one and no actor. Only the command on the
   * hosting machine may call it.
   */
  async resetPassword(newPassword: string): Promise<UserDto> {
    const user = this.database.select().from(users).get();
    if (!user) {
      throw new DomainError('conflict', 'There is no user yet: open the web page to create one.');
    }
    if (!newPassword) throw new DomainError('invalid', 'Give a new password.');

    this.database
      .update(users)
      .set({ passwordHash: await hashPassword(newPassword) })
      .where(eq(users.id, user.id))
      .run();

    return { id: user.id, name: user.name };
  }

  private hasUser(): boolean {
    return this.database.select({ id: users.id }).from(users).get() !== undefined;
  }

  /** `null` if there already is a user. */
  private async insertFirstUser(password: string): Promise<Actor | null> {
    const passwordHash = await hashPassword(password);

    // Another request may have created the user during the hashing. A transaction is synchronous,
    // so nothing comes between this check and the insert.
    return this.database.transaction(
      (transaction) => {
        if (transaction.select({ id: users.id }).from(users).get()) return null;

        const user = transaction
          .insert(users)
          .values({
            name: this.defaultUserName,
            passwordHash,
            createdAt: new Date().toISOString(),
          })
          .returning()
          .get();

        return {
          userId: user.id,
          tokenId: null,
          role: 'user',
          name: user.name,
          projectAccess: 'all',
        };
      },
      { behavior: 'immediate' },
    );
  }

  private findRow(userId: number): typeof users.$inferSelect {
    const user = this.database.select().from(users).where(eq(users.id, userId)).get();
    if (!user) throw new DomainError('not_found', 'This user no longer exists. Log in again.');

    return user;
  }
}
