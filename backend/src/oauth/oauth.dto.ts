import type { CreateTokenDto } from '../tokens/tokens.dto.js';

/** What the user sees before letting a client connect. */
export interface ConnectionRequestDto {
  /** As the client calls itself. Anyone can claim any name. */
  clientName: string;
  /** The website that publishes the client's details, or `null` if it only registered itself. */
  clientHost: string | null;
  /** Where the browser goes next, as host and port. */
  redirectHost: string;
  /** Leads back to the client with a refusal. */
  refusalUrl: string;
}

export interface ApproveConnectionDto extends CreateTokenDto {
  /** The query string the client opened the page with. */
  request: string;
}

export interface ApprovedConnectionDto {
  /** Leads back to the client with the code it gets its tokens for. */
  redirectUrl: string;
}

/** What a client says about itself, in its own metadata document or when it registers. */
export interface ClientMetadata {
  client_name: string;
  redirect_uris: string[];
}

export type RegisterClientDto = Partial<Pick<ClientMetadata, 'client_name'>> &
  Omit<ClientMetadata, 'client_name'>;

export type TokenRequestDto =
  | {
      grant_type: 'authorization_code';
      client_id: string;
      code: string;
      redirect_uri: string;
      code_verifier: string;
      resource?: string | undefined;
    }
  | {
      grant_type: 'refresh_token';
      client_id: string;
      refresh_token: string;
      resource?: string | undefined;
    };

export interface RevokeDto {
  client_id: string;
  token: string;
}

export interface TokenResponseDto {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  refresh_token: string;
}
