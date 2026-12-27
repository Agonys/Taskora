import { DomainError } from './errors.js';

export const TOKEN_ROLES = ['orchestrator', 'worker'] as const;
export type TokenRole = (typeof TOKEN_ROLES)[number];

/** `user` is the person in the web page; the others are agents with a token. */
export type ActorRole = 'user' | TokenRole;

/** Which projects someone may see: all of them, later ones included, or those with these ids. */
export type ProjectAccess = 'all' | readonly number[];

/** Who is acting. Every service call that a caller can reach takes one. */
export interface Actor {
  userId: number;
  /** `null` when the user acts in person. */
  tokenId: number | null;
  role: ActorRole;
  /** The user's or the token's name, kept with what they write. */
  name: string;
  /** To everything else, a project outside it doesn't exist. */
  projectAccess: ProjectAccess;
}

export interface AuthorDto {
  role: ActorRole;
  name: string;
}

/** The orchestrator acts as the user; workers only read and comment. */
export function requireManager(actor: Actor): void {
  if (actor.role !== 'worker') return;

  throw new DomainError(
    'forbidden',
    'Workers can only read and comment. Ask the orchestrator with add_comment.',
  );
}

export function requireUser(actor: Actor): void {
  if (actor.role === 'user') return;

  throw new DomainError('forbidden', 'Passwords and tokens are managed only in the web page.');
}
