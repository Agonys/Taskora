import * as z from 'zod';
import { RELATION_TYPES } from '../relations/relations.dto.js';
import {
  SORT_ORDERS,
  TICKET_PRIORITIES,
  TICKET_SORTS,
  TICKET_STATUSES,
} from '../tickets/tickets.dto.js';

// Unknown fields are refused, so a misspelled one isn't silently ignored.

const ticketKey = z.string().describe('Ticket key, such as BIL-12');

const REUSE = 'Call list_labels first and use a matching label: a new name becomes a new label';

/** The fields that can be left out both when creating and when updating. */
const optionalFields = {
  description: z.string().optional().describe('Markdown'),
  status: z.enum(TICKET_STATUSES).optional(),
  priority: z.enum(TICKET_PRIORITIES).optional(),
  labels: z.array(z.string()).optional().describe(`Replaces all labels. ${REUSE}`),
  dueDate: z.string().nullable().optional().describe('YYYY-MM-DD; null clears it'),
  release: z
    .string()
    .nullable()
    .optional()
    .describe('Version it ships in, such as 0.95.0; null clears it'),
  branch: z.string().nullable().optional(),
  threadLink: z.string().nullable().optional(),
};

const timestamp = z.string().describe('ISO 8601 with a time zone, such as 2025-03-01T14:30:00Z');

export const listTicketsSchema = z.strictObject({
  project: z.string().describe('Project key'),
  status: z.array(z.enum(TICKET_STATUSES)).min(1).optional().describe('Any of these'),
  label: z.string().optional().describe('Only tickets with this label'),
  release: z.string().optional().describe('Only tickets of exactly this release, in any case'),
  text: z.string().optional().describe('Searched in key, title, description and comments'),
  waiting: z.boolean().optional().describe('Only tickets that wait for the user'),
  trash: z.boolean().optional().describe('Lists the trash instead'),
  changedSince: timestamp
    .optional()
    .describe('Only tickets changed after this ISO 8601 time, such as an earlier updatedAt'),
  sort: z.enum(TICKET_SORTS).optional().describe('Defaults to updatedAt'),
  order: z
    .enum(SORT_ORDERS)
    .optional()
    .describe(
      'Defaults to desc for updatedAt and createdAt, else asc. Ascending priority is none to ' +
        'urgent, ascending status is Backlog to Canceled',
    ),
  limit: z.int().min(1).optional().describe('Page size; defaults to 20'),
  offset: z.int().min(0).optional().describe('The nextOffset of the previous page'),
});

export const listLabelsSchema = z.strictObject({
  project: z.string().describe('Project key'),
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
  appendDescription: z
    .string()
    .optional()
    .describe(
      'Markdown added as a new paragraph at the end of the description; needs no version. ' +
        'Not with description',
    ),
  addLabels: z
    .array(z.string())
    .optional()
    .describe(`Labels to add, keeping the others. Not with labels. ${REUSE}`),
  removeLabels: z
    .array(z.string())
    .optional()
    .describe('Labels to remove, keeping the others; missing ones are ignored. Not with labels'),
  version: z.int().optional().describe('Current version, to change the title or description'),
});

export const ticketKeySchema = z.strictObject({ key: ticketKey });

export const addCommentSchema = z.strictObject({
  key: ticketKey,
  body: z.string().describe('Markdown'),
  needsUser: z.boolean().optional().describe('Asks the user a question'),
  resolves: z.boolean().optional().describe('Closes open questions; orchestrator only'),
});

const commentId = z.int().describe('Comment id, from get_ticket with comments');

export const editCommentSchema = z.strictObject({
  key: ticketKey,
  id: commentId,
  body: z.string().describe('Markdown; replaces the whole text'),
});

export const deleteCommentSchema = z.strictObject({ key: ticketKey, id: commentId });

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
