import { integer, sqliteTable, text, unique } from 'drizzle-orm/sqlite-core';
import { projects } from '../projects/projects.schema.js';
import type { TicketPriority, TicketStatus } from './tickets.dto.js';

export const tickets = sqliteTable(
  'tickets',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    projectId: integer('project_id')
      .notNull()
      .references(() => projects.id),
    number: integer('number').notNull(),
    key: text('key').notNull().unique(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    status: text('status').$type<TicketStatus>().notNull(),
    priority: text('priority').$type<TicketPriority>().notNull(),
    labels: text('labels', { mode: 'json' }).$type<string[]>().notNull(),
    dueDate: text('due_date'),
    branch: text('branch'),
    threadLink: text('thread_link'),
    version: integer('version').notNull().default(1),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    startedAt: text('started_at'),
    completedAt: text('completed_at'),
    deletedAt: text('deleted_at'),
  },
  (table) => [unique('tickets_project_number').on(table.projectId, table.number)],
);
