import type { TokenRole } from '../common/actor.js';

/** The choice of projects, as the user makes it. */
export interface ProjectAccessDto {
  /** Projects created later included. */
  allProjects: boolean;
  /** Keys of the chosen projects; empty with `allProjects`, otherwise at least one. */
  projects: string[];
}

/** `connection` is an agent that signed in; `token` has a secret that the user copied. */
export const TOKEN_KINDS = ['token', 'connection'] as const;
export type TokenKind = (typeof TOKEN_KINDS)[number];

export interface CreateTokenDto {
  name: string;
  role: TokenRole;
  projectAccess: ProjectAccessDto;
}

export interface TokenDto {
  id: number;
  kind: TokenKind;
  name: string;
  role: TokenRole;
  createdAt: string;
  revokedAt: string | null;
  /** When the agent has to sign in again, unless it uses the connection before. */
  expiresAt: string | null;
  projectAccess: ProjectAccessDto;
}

export interface CreatedTokenDto extends TokenDto {
  /** Shown once; only its hash is stored. */
  secret: string;
}
