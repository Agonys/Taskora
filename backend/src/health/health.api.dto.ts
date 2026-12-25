import { z } from 'zod';
import type { HealthDto } from './health.dto.js';

export const healthSchema = z
  .strictObject({ status: z.literal('ok') })
  .meta({ id: 'Health' }) satisfies z.ZodType<HealthDto>;
