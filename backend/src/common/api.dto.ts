import { z } from 'zod';

/** The body of every refused request. */
export const apiErrorSchema = z
  .object({ statusCode: z.int(), message: z.string() })
  .meta({ id: 'ApiError' });

/** Query strings carry no booleans. */
export const booleanQuery = z.enum(['true', 'false']).transform((value) => value === 'true');

export const authorSchema = z
  .strictObject({ role: z.enum(['user', 'orchestrator', 'worker']), name: z.string() })
  .meta({ id: 'Author' });
