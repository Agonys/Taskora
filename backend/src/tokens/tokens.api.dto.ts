import { z } from 'zod';
import { TOKEN_ROLES } from '../common/actor.js';
import {
  type CreatedTokenDto,
  type CreateTokenDto,
  type ProjectAccessDto,
  TOKEN_KINDS,
  type TokenDto,
} from './tokens.dto.js';

export const roleSchema = z.enum(TOKEN_ROLES).meta({ id: 'TokenRole' });

export const projectAccessSchema = z
  .strictObject({ allProjects: z.boolean(), projects: z.array(z.string()) })
  .meta({ id: 'ProjectAccess' }) satisfies z.ZodType<ProjectAccessDto>;

export const createTokenSchema = z
  .strictObject({ name: z.string(), role: roleSchema, projectAccess: projectAccessSchema })
  .meta({ id: 'CreateToken' }) satisfies z.ZodType<CreateTokenDto>;

const tokenShape = {
  id: z.int(),
  kind: z.enum(TOKEN_KINDS).meta({ id: 'TokenKind' }),
  name: z.string(),
  role: roleSchema,
  createdAt: z.string(),
  revokedAt: z.string().nullable(),
  expiresAt: z.string().nullable(),
  projectAccess: projectAccessSchema,
};

export const tokenSchema = z
  .strictObject(tokenShape)
  .meta({ id: 'Token' }) satisfies z.ZodType<TokenDto>;

export const createdTokenSchema = z
  .strictObject({ ...tokenShape, secret: z.string() })
  .meta({ id: 'CreatedToken' }) satisfies z.ZodType<CreatedTokenDto>;
