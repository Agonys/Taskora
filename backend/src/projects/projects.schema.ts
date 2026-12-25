import { blob, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { users } from '../users/users.schema.js';

export const projects = sqliteTable('projects', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id),
  name: text('name').notNull(),
  keyPrefix: text('key_prefix').notNull().unique(),
  archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
  // `null` is the default look.
  color: text('color'),
  icon: text('icon'),
  // Only ever goes up, so a ticket key is never reused.
  nextTicketNumber: integer('next_ticket_number').notNull().default(1),
  createdAt: text('created_at').notNull(),
});

/** Apart from the project, so that reading projects doesn't go through the images. */
export const projectIcons = sqliteTable('project_icons', {
  projectId: integer('project_id')
    .primaryKey()
    .references(() => projects.id),
  // In the database, so that backups hold the images too.
  png: blob('png', { mode: 'buffer' }).notNull(),
  tinted: integer('tinted', { mode: 'boolean' }).notNull(),
  updatedAt: text('updated_at').notNull(),
});
