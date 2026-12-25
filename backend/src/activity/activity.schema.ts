import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import type { ActorRole } from '../common/actor.js';
import { tickets } from '../tickets/tickets.schema.js';
import { tokens } from '../tokens/tokens.schema.js';
import { users } from '../users/users.schema.js';

export const activity = sqliteTable(
  'activity',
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
    field: text('field').notNull(),
    oldValue: text('old_value'),
    newValue: text('new_value'),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('activity_ticket').on(table.ticketId)],
);
