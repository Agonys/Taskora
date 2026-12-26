import { z } from 'zod';
import { authorSchema } from '../common/api.dto.js';
import type { CommentDto, CreateCommentDto, UpdateCommentDto } from './comments.dto.js';

export const createCommentSchema = z
  .strictObject({
    body: z.string(),
    needsUser: z.boolean().optional(),
    resolves: z.boolean().optional(),
  })
  .meta({ id: 'CreateComment' }) satisfies z.ZodType<CreateCommentDto>;

export const updateCommentSchema = z
  .strictObject({ body: z.string() })
  .meta({ id: 'UpdateComment' }) satisfies z.ZodType<UpdateCommentDto>;

export const commentSchema = z
  .strictObject({
    id: z.int(),
    author: authorSchema,
    body: z.string(),
    needsUser: z.boolean(),
    resolves: z.boolean(),
    createdAt: z.string(),
  })
  .meta({ id: 'Comment' }) satisfies z.ZodType<CommentDto>;
