import { z } from 'zod';
import { colorSchema } from '../common/api.dto.js';
import type { CreateLabelDto, LabelDto, UpdateLabelDto } from '../labels/labels.dto.js';

export const createLabelSchema = z
  .strictObject({ project: z.string(), name: z.string(), color: colorSchema.optional() })
  .meta({ id: 'CreateLabel' }) satisfies z.ZodType<CreateLabelDto>;

export const updateLabelSchema = z
  .strictObject({ name: z.string().optional(), color: colorSchema.optional() })
  .meta({ id: 'UpdateLabel' }) satisfies z.ZodType<UpdateLabelDto>;

export const mergeLabelSchema = z.strictObject({ into: z.int() }).meta({ id: 'MergeLabel' });

export const labelSchema = z
  .strictObject({
    id: z.int(),
    project: z.string(),
    name: z.string(),
    color: colorSchema,
    tickets: z.int(),
  })
  .meta({ id: 'Label' }) satisfies z.ZodType<LabelDto>;
