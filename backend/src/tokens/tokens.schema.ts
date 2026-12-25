import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import type { TokenRole } from '../common/actor.js';
import { users } from '../users/users.schema.js';

export const tokens = sqliteTable('tokens', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id),
  name: text('name').notNull(),
  role: text('role').$type<TokenRole>().notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  createdAt: text('created_at').notNull(),
  // Revoked tokens stay, because comments and history refer to them.
  revokedAt: text('revoked_at'),
});
