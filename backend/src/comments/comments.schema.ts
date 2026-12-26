import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import type { ActorRole } from '../common/actor.js';
import { tickets } from '../tickets/tickets.schema.js';
import { tokens } from '../tokens/tokens.schema.js';
import { users } from '../users/users.schema.js';

export const comments = sqliteTable(
  'comments',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    ticketId: integer('ticket_id')
      .notNull()
      .references(() => tickets.id),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id),
    tokenId: integer('token_id').references(() => tokens.id),
    authorRole: text('author_role').$type<ActorRole>().notNull(),
    authorName: text('author_name').notNull(),
    body: text('body').notNull(),
    needsUser: integer('needs_user', { mode: 'boolean' }).notNull(),
    resolves: integer('resolves', { mode: 'boolean' }).notNull(),
    createdAt: text('created_at').notNull(),
    // Deleted comments stay stored, but nothing shows them.
    deletedAt: text('deleted_at'),
  },
  (table) => [index('comments_ticket').on(table.ticketId)],
);
