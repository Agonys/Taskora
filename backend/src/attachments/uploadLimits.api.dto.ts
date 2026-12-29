import { z } from 'zod';
import type { ProjectUploadLimitsDto, UploadLimitsDto } from './uploadLimits.dto.js';

export const uploadLimitsSchema = z
  .strictObject({
    maxFileBytes: z.int(),
    uploadsPerWindow: z.int(),
    maxFilesPerTicket: z.int(),
    maxStorageBytes: z.int(),
  })
  .meta({ id: 'UploadLimits' }) satisfies z.ZodType<UploadLimitsDto>;

export const projectUploadLimitsSchema = z
  .strictObject({
    limits: uploadLimitsSchema,
    usage: z.strictObject({ storageBytes: z.int(), recentUploads: z.int() }),
    defaults: uploadLimitsSchema,
    largestMaxFileBytes: z.int(),
  })
  .meta({ id: 'ProjectUploadLimits' }) satisfies z.ZodType<ProjectUploadLimitsDto>;
