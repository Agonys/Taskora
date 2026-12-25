import { z } from 'zod';
import { ticketStatusSchema } from '../tickets/tickets.api.dto.js';
import {
  type LinkTicketsDto,
  type ParentDto,
  RELATION_TYPES,
  type RelationDto,
} from './relations.dto.js';

const linkShape = { from: z.string(), to: z.string(), type: z.enum(RELATION_TYPES) };

export const linkSchema = z
  .strictObject(linkShape)
  .meta({ id: 'Link' }) satisfies z.ZodType<LinkTicketsDto>;

// Without a name, so that the document lists its fields as separate query parameters.
export const unlinkSchema = z.strictObject(linkShape) satisfies z.ZodType<LinkTicketsDto>;

export const relationSchema = z
  .strictObject({
    kind: z.enum(['parent', 'child', 'blocks', 'blocked_by', 'related']),
    key: z.string(),
    title: z.string(),
    status: ticketStatusSchema,
    trashed: z.boolean(),
  })
  .meta({ id: 'Relation' }) satisfies z.ZodType<RelationDto>;

export const parentSchema = z
  .strictObject({ key: z.string(), title: z.string() })
  .meta({ id: 'Parent' }) satisfies z.ZodType<ParentDto>;
