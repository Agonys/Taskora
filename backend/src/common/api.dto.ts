import { z } from 'zod';
import { COLOR_NAMES, HEX_COLOR } from './colors.js';

/** The body of every refused request. */
export const apiErrorSchema = z
  .object({ statusCode: z.int(), message: z.string() })
  .meta({ id: 'ApiError' });

/** Query strings carry no booleans. */
export const booleanQuery = z.enum(['true', 'false']).transform((value) => value === 'true');

export const authorSchema = z
  .strictObject({ role: z.enum(['user', 'orchestrator', 'worker']), name: z.string() })
  .meta({ id: 'Author' });

export const colorSchema = z.union([
  z.enum(COLOR_NAMES).meta({ id: 'ColorName' }),
  z.string().regex(HEX_COLOR),
]);
