import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { users } from '../users/users.schema.js';

export const projects = sqliteTable('projects', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id),
  name: text('name').notNull(),
  keyPrefix: text('key_prefix').notNull().unique(),
  archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
  // Only ever goes up, so a ticket key is never reused.
  nextTicketNumber: integer('next_ticket_number').notNull().default(1),
  createdAt: text('created_at').notNull(),
});
