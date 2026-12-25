import { sql } from 'drizzle-orm';
import { integer, sqliteTable, text, unique, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { tickets } from '../tickets/tickets.schema.js';
import type { RelationType } from './relations.dto.js';

export const relations = sqliteTable(
  'relations',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    fromTicketId: integer('from_ticket_id')
      .notNull()
      .references(() => tickets.id),
    toTicketId: integer('to_ticket_id')
      .notNull()
      .references(() => tickets.id),
    type: text('type').$type<RelationType>().notNull(),
  },
  (table) => [
    unique('relations_link').on(table.fromTicketId, table.toTicketId, table.type),
    uniqueIndex('relations_one_parent')
      .on(table.toTicketId)
      .where(sql`${table.type} = 'parent'`),
  ],
);
