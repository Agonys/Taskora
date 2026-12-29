import { index, integer, primaryKey, sqliteTable, text, unique } from 'drizzle-orm/sqlite-core';
import { projects } from '../projects/projects.schema.js';
import { tickets } from '../tickets/tickets.schema.js';

export const labels = sqliteTable(
  'labels',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    projectId: integer('project_id')
      .notNull()
      .references(() => projects.id),
    name: text('name').notNull(),
    color: text('color').notNull(),
  },
  // Names that differ only in case are refused by the service; some were on tickets before that.
  (table) => [unique('labels_project_name').on(table.projectId, table.name)],
);

export const ticketLabels = sqliteTable(
  'ticket_labels',
  {
    ticketId: integer('ticket_id')
      .notNull()
      .references(() => tickets.id, { onDelete: 'cascade' }),
    labelId: integer('label_id')
      .notNull()
      .references(() => labels.id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({ columns: [table.ticketId, table.labelId] }),
    index('ticket_labels_label').on(table.labelId),
  ],
);
