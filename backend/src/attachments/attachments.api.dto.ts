import { z } from 'zod';
import { authorSchema, booleanQuery } from '../common/api.dto.js';
import type { AttachmentDto, UploadOptions } from './attachments.dto.js';

export const uploadQuerySchema = z.strictObject({
  optimize: booleanQuery.optional(),
  // Only for files from another tracker: see `ALLOW_IMPORT`.
  createdAt: z.string().optional(),
  author: z.string().optional(),
}) satisfies z.ZodType<UploadOptions>;

export const attachmentSchema = z
  .strictObject({
    id: z.int(),
    fileName: z.string(),
    contentType: z.string(),
    size: z.int(),
    author: authorSchema,
    createdAt: z.string(),
  })
  .meta({ id: 'Attachment' }) satisfies z.ZodType<AttachmentDto>;
