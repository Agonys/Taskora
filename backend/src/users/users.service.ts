import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { type Actor, requireUser } from '../common/actor.js';
import { DomainError } from '../common/errors.js';
import { DATABASE, type Database } from '../database/database.module.js';
import { hashPassword, verifyPassword } from './passwords.js';
import type { ChangePasswordDto, DefaultUser, LoginDto, UserDto } from './users.dto.js';
import { users } from './users.schema.js';

/** Injection token for the configured default user. */
export const DEFAULT_USER = Symbol('DEFAULT_USER');

@Injectable()
export class UsersService implements OnModuleInit {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    @Inject(DEFAULT_USER) private readonly defaultUser: DefaultUser,
  ) {}

  /** Creates the default user on the first start. Needs a migrated database. */
  async onModuleInit(): Promise<void> {
    if (this.database.select({ id: users.id }).from(users).get()) return;

    const { name, password } = this.defaultUser;
    if (!password) {
      throw new Error('Set DEFAULT_USER_PASSWORD to create the first user, e.g. in backend/.env.');
    }

    this.database
      .insert(users)
      .values({
        name,
        passwordHash: await hashPassword(password),
        createdAt: new Date().toISOString(),
      })
      .run();
  }

  /** The actor for a correct name and password, otherwise `null`. */
  async logIn({ name, password }: LoginDto): Promise<Actor | null> {
    const user = this.database.select().from(users).where(eq(users.name, name)).get();
    if (!user || !(await verifyPassword(password, user.passwordHash))) return null;

    return { userId: user.id, tokenId: null, role: 'user', name: user.name };
  }

  /** The actor for an already logged-in user. */
  findActor(userId: number): Actor | null {
    const user = this.database.select().from(users).where(eq(users.id, userId)).get();
    if (!user) return null;

    return { userId: user.id, tokenId: null, role: 'user', name: user.name };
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

  private findRow(userId: number): typeof users.$inferSelect {
    const user = this.database.select().from(users).where(eq(users.id, userId)).get();
    if (!user) throw new DomainError('not_found', 'This user no longer exists. Log in again.');

    return user;
  }
}
