import { z } from 'zod';
import { authorSchema } from '../common/api.dto.js';
import type { ActivityDto } from './activity.dto.js';

export const activitySchema = z
  .strictObject({
    field: z.string(),
    oldValue: z.string().nullable(),
    newValue: z.string().nullable(),
    author: authorSchema,
    createdAt: z.string(),
  })
  .meta({ id: 'Activity' }) satisfies z.ZodType<ActivityDto>;
