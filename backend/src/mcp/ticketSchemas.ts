import * as z from 'zod';
import { RELATION_TYPES } from '../relations/relations.dto.js';
import { TICKET_PRIORITIES, TICKET_STATUSES } from '../tickets/tickets.dto.js';

// Unknown fields are refused, so a misspelled one isn't silently ignored.

const ticketKey = z.string().describe('Ticket key, such as BIL-12');

/** The fields that can be left out both when creating and when updating. */
const optionalFields = {
  description: z.string().optional().describe('Markdown'),
  status: z.enum(TICKET_STATUSES).optional(),
  priority: z.enum(TICKET_PRIORITIES).optional(),
  labels: z.array(z.string()).optional().describe('Replaces all labels'),
  dueDate: z.string().nullable().optional().describe('YYYY-MM-DD; null clears it'),
  branch: z.string().nullable().optional(),
  threadLink: z.string().nullable().optional(),
};

export const listTicketsSchema = z.strictObject({
  project: z.string().describe('Project key'),
  status: z.enum(TICKET_STATUSES).optional(),
  label: z.string().optional(),
  text: z.string().optional().describe('Searched in key, title and description'),
  waiting: z.boolean().optional().describe('Only tickets that wait for the user'),
  trash: z.boolean().optional().describe('Lists the trash instead'),
  limit: z.int().min(1).optional().describe('Defaults to 20'),
});

export const getTicketSchema = z.strictObject({
  key: ticketKey,
  comments: z.boolean().optional(),
  history: z.boolean().optional(),
});

export const createTicketSchema = z.strictObject({
  project: z.string().describe('Project key'),
  title: z.string(),
  ...optionalFields,
});

const timestamp = z.string().describe('ISO 8601 with a time zone, such as 2025-03-01T14:30:00Z');

export const importTicketSchema = createTicketSchema.extend({
  number: z.int().min(1).optional().describe('Gives the key PREFIX-number; else the next one'),
  createdAt: timestamp,
  updatedAt: timestamp.optional().describe('Defaults to createdAt'),
  startedAt: timestamp.optional(),
  completedAt: timestamp.optional().describe('Only with status Done'),
});

export const importCommentSchema = z.strictObject({
  key: ticketKey,
  body: z.string().describe('Markdown'),
  createdAt: timestamp,
  author: z.string().optional().describe("Who wrote it; else your token's name"),
});

export const updateTicketSchema = z.strictObject({
  key: ticketKey,
  title: z.string().optional(),
  ...optionalFields,
  version: z.int().optional().describe('Current version, to change the title or description'),
});

export const ticketKeySchema = z.strictObject({ key: ticketKey });

export const addCommentSchema = z.strictObject({
  key: ticketKey,
  body: z.string().describe('Markdown'),
  needsUser: z.boolean().optional().describe('Asks the user a question'),
  resolves: z.boolean().optional().describe('Closes open questions; orchestrator only'),
});

export const attachmentSchema = z.strictObject({
  key: ticketKey,
  id: z.int().describe('Attachment id, from get_ticket'),
});

export const linkTicketsSchema = z.strictObject({
  from: ticketKey,
  to: ticketKey,
  type: z.enum(RELATION_TYPES).describe('`from` is the parent of, blocks or is related to `to`'),
  remove: z.boolean().optional(),
});
