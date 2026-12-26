import { z } from 'zod';
import { activitySchema } from '../activity/activity.api.dto.js';
import { attachmentSchema } from '../attachments/attachments.api.dto.js';
import { commentSchema } from '../comments/comments.api.dto.js';
import { booleanQuery } from '../common/api.dto.js';
import { parentSchema, relationSchema } from '../relations/relations.api.dto.js';
import { summaryShape, ticketShape, ticketStatusSchema } from '../tickets/tickets.api.dto.js';
import { SORT_ORDERS, TICKET_SORTS } from '../tickets/tickets.dto.js';
import type { ListedTicketDto, ListTicketsDto, TicketDetailDto } from './ticket-views.dto.js';

export const listTicketsSchema = z.strictObject({
  project: z.string(),
  status: ticketStatusSchema.optional(),
  label: z.string().optional(),
  text: z.string().optional(),
  waiting: booleanQuery.optional(),
  trash: booleanQuery.optional(),
  sort: z.enum(TICKET_SORTS).optional(),
  order: z.enum(SORT_ORDERS).optional(),
  // All tickets when left out, unlike the MCP tool.
  limit: z.coerce.number().int().min(1).optional(),
}) satisfies z.ZodType<ListTicketsDto>;

export const listedTicketSchema = z
  .strictObject({ ...summaryShape, parent: parentSchema.nullable() })
  .meta({ id: 'ListedTicket' }) satisfies z.ZodType<ListedTicketDto>;

/** A ticket with everything its page shows. */
export const ticketDetailSchema = z
  .strictObject({
    ...ticketShape,
    relations: z.array(relationSchema),
    attachments: z.array(attachmentSchema),
    comments: z.array(commentSchema),
    commentsInTotal: z.int(),
    history: z.array(activitySchema),
  })
  .meta({ id: 'TicketDetail' }) satisfies z.ZodType<TicketDetailDto>;
