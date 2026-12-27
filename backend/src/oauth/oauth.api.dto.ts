import { z } from 'zod';
import { createTokenSchema } from '../tokens/tokens.api.dto.js';
import type {
  ApproveConnectionDto,
  ApprovedConnectionDto,
  ClientMetadata,
  ConnectionRequestDto,
  RegisterClientDto,
  RevokeDto,
  TokenRequestDto,
} from './oauth.dto.js';

// The web page's side.

export const requestQuerySchema = z.strictObject({ request: z.string() });

export const connectionRequestSchema = z
  .strictObject({
    clientName: z.string(),
    clientHost: z.string().nullable(),
    redirectHost: z.string(),
    refusalUrl: z.string(),
  })
  .meta({ id: 'ConnectionRequest' }) satisfies z.ZodType<ConnectionRequestDto>;

export const approveConnectionSchema = createTokenSchema
  .extend({ request: z.string() })
  .meta({ id: 'ApproveConnection' }) satisfies z.ZodType<ApproveConnectionDto>;

export const approvedConnectionSchema = z
  .strictObject({ redirectUrl: z.string() })
  .meta({ id: 'ApprovedConnection' }) satisfies z.ZodType<ApprovedConnectionDto>;

// The client's side, in the words of the OAuth standards. Unknown fields are ignored, as those ask.

export const authorizationRequestSchema = z.object({
  response_type: z.literal('code'),
  client_id: z.string(),
  redirect_uri: z.string(),
  code_challenge: z.string().regex(/^[\w-]{43}$/),
  code_challenge_method: z.literal('S256'),
  state: z.string().optional(),
  resource: z.string().optional(),
});
export type AuthorizationRequest = z.infer<typeof authorizationRequestSchema>;

const clientShape = {
  client_name: z.string().trim().min(1).max(200),
  redirect_uris: z.array(z.string().max(2000)).min(1).max(50),
};

export const registerClientSchema = z.object({
  ...clientShape,
  client_name: z.string().max(200).optional(),
}) satisfies z.ZodType<RegisterClientDto>;

/** A client that has keys to prove itself with is refused, as nothing here would check them. */
export const clientDocumentSchema = z.object({
  ...clientShape,
  client_id: z.string(),
  token_endpoint_auth_method: z.literal('none').optional(),
}) satisfies z.ZodType<ClientMetadata>;

export const tokenRequestSchema = z.discriminatedUnion('grant_type', [
  z.object({
    grant_type: z.literal('authorization_code'),
    client_id: z.string(),
    code: z.string(),
    redirect_uri: z.string(),
    code_verifier: z.string().regex(/^[\w.~-]{43,128}$/),
    resource: z.string().optional(),
  }),
  z.object({
    grant_type: z.literal('refresh_token'),
    client_id: z.string(),
    refresh_token: z.string(),
    resource: z.string().optional(),
  }),
]) satisfies z.ZodType<TokenRequestDto>;

export const revokeSchema = z.object({
  client_id: z.string(),
  token: z.string(),
}) satisfies z.ZodType<RevokeDto>;
