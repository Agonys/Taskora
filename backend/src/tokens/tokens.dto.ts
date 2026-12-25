import type { TokenRole } from '../common/actor.js';

export interface CreateTokenDto {
  name: string;
  role: TokenRole;
}

export interface TokenDto {
  id: number;
  name: string;
  role: TokenRole;
  createdAt: string;
  revokedAt: string | null;
}

export interface CreatedTokenDto extends TokenDto {
  /** Shown once; only its hash is stored. */
  secret: string;
}
