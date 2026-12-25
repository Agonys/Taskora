import { z } from 'zod';
import { activitySchema } from '../activity/activity.api.dto.js';
import { commentSchema } from '../comments/comments.api.dto.js';
import { booleanQuery } from '../common/api.dto.js';
import { relationSchema } from '../relations/relations.api.dto.js';
import { ticketShape, ticketStatusSchema } from '../tickets/tickets.api.dto.js';
import { SORT_ORDERS, TICKET_SORTS } from '../tickets/tickets.dto.js';
import type { ListTicketsDto, TicketDetailDto } from './ticket-views.dto.js';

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

/** A ticket with everything its page shows. */
export const ticketDetailSchema = z
  .strictObject({
    ...ticketShape,
    relations: z.array(relationSchema),
    comments: z.array(commentSchema),
    history: z.array(activitySchema),
  })
  .meta({ id: 'TicketDetail' }) satisfies z.ZodType<TicketDetailDto>;
