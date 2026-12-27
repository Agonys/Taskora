import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import type { TokenRole } from '../common/actor.js';
import { projects } from '../projects/projects.schema.js';
import { users } from '../users/users.schema.js';

export const tokens = sqliteTable('tokens', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id),
  name: text('name').notNull(),
  role: text('role').$type<TokenRole>().notNull(),
  // Null for an agent that signed in: the `oauth` feature keeps its short-lived tokens.
  tokenHash: text('token_hash').unique(),
  createdAt: text('created_at').notNull(),
  // Includes projects created later. Without it, only those in `tokenProjects`.
  allProjects: integer('all_projects', { mode: 'boolean' }).notNull().default(false),
  // Revoked tokens stay, because comments and history refer to them.
  revokedAt: text('revoked_at'),
  // Only for an agent that signed in; every use of its refresh token moves it on.
  expiresAt: text('expires_at'),
});

export const tokenProjects = sqliteTable(
  'token_projects',
  {
    tokenId: integer('token_id')
      .notNull()
      .references(() => tokens.id),
    projectId: integer('project_id')
      .notNull()
      .references(() => projects.id),
  },
  (table) => [primaryKey({ columns: [table.tokenId, table.projectId] })],
);
