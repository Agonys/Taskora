import { blob, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import type { ActorRole } from '../common/actor.js';
import { projects } from '../projects/projects.schema.js';
import { tickets } from '../tickets/tickets.schema.js';
import { tokens } from '../tokens/tokens.schema.js';
import { users } from '../users/users.schema.js';

export const attachments = sqliteTable(
  'attachments',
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
    fileName: text('file_name').notNull(),
    contentType: text('content_type').notNull(),
    size: integer('size').notNull(),
    createdAt: text('created_at').notNull(),
    // Last, so that reading the other columns doesn't go through the file. In the database, so
    // that backups hold the files too.
    data: blob('data', { mode: 'buffer' }).notNull(),
  },
  (table) => [index('attachments_ticket').on(table.ticketId)],
);

/** Only for projects whose limits the user has changed; the others have the defaults. */
export const uploadLimits = sqliteTable('upload_limits', {
  projectId: integer('project_id')
    .primaryKey()
    .references(() => projects.id),
  maxFileBytes: integer('max_file_bytes').notNull(),
  uploadsPerWindow: integer('uploads_per_window').notNull(),
  maxFilesPerTicket: integer('max_files_per_ticket').notNull(),
  maxStorageBytes: integer('max_storage_bytes').notNull(),
});
