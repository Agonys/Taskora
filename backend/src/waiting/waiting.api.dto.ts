import { z } from 'zod';
import { commentSchema } from '../comments/comments.api.dto.js';
import { summaryShape } from '../tickets/tickets.api.dto.js';
import type { WaitingTicketDto } from './waiting.dto.js';

export const waitingTicketSchema = z
  .strictObject({ ...summaryShape, question: commentSchema.nullable() })
  .meta({ id: 'WaitingTicket' }) satisfies z.ZodType<WaitingTicketDto>;
