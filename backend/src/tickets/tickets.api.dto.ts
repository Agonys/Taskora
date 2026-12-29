import { z } from 'zod';
import {
  type CreateTicketDto,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  type TicketDto,
  type TicketSummaryDto,
  type UpdateTicketDto,
} from './tickets.dto.js';

export const ticketStatusSchema = z.enum(TICKET_STATUSES).meta({ id: 'TicketStatus' });
const prioritySchema = z.enum(TICKET_PRIORITIES).meta({ id: 'TicketPriority' });

// What is allowed beyond the type, such as a title that isn't empty, is checked by the service.
const fields = {
  title: z.string().optional(),
  description: z.string().optional(),
  status: ticketStatusSchema.optional(),
  priority: prioritySchema.optional(),
  labels: z.array(z.string()).optional(),
  dueDate: z.string().nullable().optional(),
  release: z.string().nullable().optional(),
  branch: z.string().nullable().optional(),
  threadLink: z.string().nullable().optional(),
};

export const createTicketSchema = z
  .strictObject({ ...fields, project: z.string(), title: z.string() })
  .meta({ id: 'CreateTicket' }) satisfies z.ZodType<CreateTicketDto>;

export const updateTicketSchema = z
  .strictObject({ ...fields, version: z.int().optional() })
  .meta({ id: 'UpdateTicket' }) satisfies z.ZodType<UpdateTicketDto>;

export const summaryShape = {
  key: z.string(),
  title: z.string(),
  status: ticketStatusSchema,
  priority: prioritySchema,
  labels: z.array(z.string()),
  dueDate: z.string().nullable(),
  updatedAt: z.string(),
};

export const ticketSummarySchema = z
  .strictObject(summaryShape)
  .meta({ id: 'TicketSummary' }) satisfies z.ZodType<TicketSummaryDto>;

export const ticketShape = {
  ...summaryShape,
  description: z.string(),
  release: z.string().nullable(),
  branch: z.string().nullable(),
  threadLink: z.string().nullable(),
  version: z.int(),
  createdAt: z.string(),
  startedAt: z.string().nullable(),
  completedAt: z.string().nullable(),
  deletedAt: z.string().nullable(),
};

export const ticketSchema = z
  .strictObject(ticketShape)
  .meta({ id: 'Ticket' }) satisfies z.ZodType<TicketDto>;
