import type { TokenRole } from '../common/actor.js';

/** The choice of projects, as the user makes it. */
export interface ProjectAccessDto {
  /** Projects created later included. */
  allProjects: boolean;
  /** Keys of the chosen projects; empty with `allProjects`, otherwise at least one. */
  projects: string[];
}

export interface CreateTokenDto {
  name: string;
  role: TokenRole;
  projectAccess: ProjectAccessDto;
}

export interface TokenDto {
  id: number;
  name: string;
  role: TokenRole;
  createdAt: string;
  revokedAt: string | null;
  projectAccess: ProjectAccessDto;
}

export interface CreatedTokenDto extends TokenDto {
  /** Shown once; only its hash is stored. */
  secret: string;
}
