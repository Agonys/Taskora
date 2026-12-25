import { z } from 'zod';
import { TOKEN_ROLES } from '../common/actor.js';
import type { CreatedTokenDto, CreateTokenDto, TokenDto } from './tokens.dto.js';

const roleSchema = z.enum(TOKEN_ROLES).meta({ id: 'TokenRole' });

export const createTokenSchema = z
  .strictObject({ name: z.string(), role: roleSchema })
  .meta({ id: 'CreateToken' }) satisfies z.ZodType<CreateTokenDto>;

const tokenShape = {
  id: z.int(),
  name: z.string(),
  role: roleSchema,
  createdAt: z.string(),
  revokedAt: z.string().nullable(),
};

export const tokenSchema = z
  .strictObject(tokenShape)
  .meta({ id: 'Token' }) satisfies z.ZodType<TokenDto>;

export const createdTokenSchema = z
  .strictObject({ ...tokenShape, secret: z.string() })
  .meta({ id: 'CreatedToken' }) satisfies z.ZodType<CreatedTokenDto>;
