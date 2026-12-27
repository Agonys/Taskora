import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { type Actor, requireUser, TOKEN_ROLES } from '../common/actor.js';
import { DomainError } from '../common/errors.js';
import { createSecret, hashSecret } from '../common/secrets.js';
import { requireOneOf, requireText } from '../common/validation.js';
import { DATABASE, type Database } from '../database/database.module.js';
import { ProjectsService } from '../projects/projects.service.js';
import type { CreatedTokenDto, CreateTokenDto, ProjectAccessDto, TokenDto } from './tokens.dto.js';
import { tokenProjects, tokens } from './tokens.schema.js';

@Injectable()
export class TokensService {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    private readonly projectsService: ProjectsService,
  ) {}

  create(actor: Actor, input: CreateTokenDto): CreatedTokenDto {
    const secret = createSecret('tsk_');
    const token = this.insert(actor, input, { tokenHash: hashSecret(secret) });

    return { ...token, secret };
  }

  /** For an agent that signs in. It has no secret of its own; see `OAuthTokensService`. */
  createConnection(actor: Actor, input: CreateTokenDto, expiresAt: Date): TokenDto {
    return this.insert(actor, input, { expiresAt: expiresAt.toISOString() });
  }

  list(actor: Actor): TokenDto[] {
    requireUser(actor);

    return this.database
      .select()
      .from(tokens)
      .where(eq(tokens.userId, actor.userId))
      .orderBy(asc(tokens.id))
      .all()
      .map((row) => this.toDto(actor, row));
  }

  /** Replaces what the token may see. Its secret stays, and the next request already follows. */
  setProjectAccess(actor: Actor, tokenId: number, access: ProjectAccessDto): TokenDto {
    requireUser(actor);

    return this.database.transaction(() => {
      const projectIds = this.requireProjectIds(actor, access);
      // `all`, because the type of `get` hides that there may be no such row.
      const [row] = this.database
        .update(tokens)
        .set({ allProjects: access.allProjects })
        .where(isActive(actor, tokenId))
        .returning()
        .all();
      if (!row) throw noActiveToken();

      this.database.delete(tokenProjects).where(eq(tokenProjects.tokenId, tokenId)).run();
      this.storeProjects(tokenId, projectIds);

      return this.toDto(actor, row);
    });
  }

  revoke(actor: Actor, tokenId: number): void {
    requireUser(actor);

    const result = this.database
      .update(tokens)
      .set({ revokedAt: new Date().toISOString() })
      .where(isActive(actor, tokenId))
      .run();
    if (!result.changes) throw noActiveToken();
  }

  /** The actor for the secret of a valid token, otherwise `null`. */
  authenticate(secret: string): Actor | null {
    const row = this.database
      .select({ id: tokens.id })
      .from(tokens)
      .where(eq(tokens.tokenHash, hashSecret(secret)))
      .get();

    return row ? this.findActor(row.id) : null;
  }

  /** The actor for a token or connection that is still valid, otherwise `null`. */
  findActor(tokenId: number): Actor | null {
    const row = this.database
      .select()
      .from(tokens)
      .where(and(eq(tokens.id, tokenId), isNull(tokens.revokedAt)))
      .get();
    if (!row || hasExpired(row)) return null;

    return {
      userId: row.userId,
      tokenId: row.id,
      role: row.role,
      name: row.name,
      projectAccess: row.allProjects ? 'all' : this.findProjectIds(row.id),
    };
  }

  /** Keeps a connection that is in use from expiring. */
  extendConnection(tokenId: number, expiresAt: Date): void {
    this.database
      .update(tokens)
      .set({ expiresAt: expiresAt.toISOString() })
      .where(eq(tokens.id, tokenId))
      .run();
  }

  /** When the agent itself signs out, or its connection may have been stolen. */
  endConnection(tokenId: number): void {
    this.database
      .update(tokens)
      .set({ revokedAt: new Date().toISOString() })
      .where(and(eq(tokens.id, tokenId), isNull(tokens.revokedAt)))
      .run();
  }

  private insert(
    actor: Actor,
    input: CreateTokenDto,
    credentials: Pick<typeof tokens.$inferInsert, 'tokenHash' | 'expiresAt'>,
  ): TokenDto {
    requireUser(actor);

    const name = requireText(input.name, 'name');
    const role = requireOneOf(input.role, TOKEN_ROLES, 'role');

    return this.database.transaction(() => {
      const projectIds = this.requireProjectIds(actor, input.projectAccess);
      const row = this.database
        .insert(tokens)
        .values({
          userId: actor.userId,
          name,
          role,
          allProjects: input.projectAccess.allProjects,
          createdAt: new Date().toISOString(),
          ...credentials,
        })
        .returning()
        .get();
      this.storeProjects(row.id, projectIds);

      return this.toDto(actor, row);
    });
  }

  /** The ids of the chosen projects, after checking that the choice says something. */
  private requireProjectIds(actor: Actor, { allProjects, projects }: ProjectAccessDto): number[] {
    if (allProjects === projects.length > 0) {
      throw new DomainError('invalid', 'Choose either all projects or at least one project.');
    }

    const chosen = projects.map((key) => this.projectsService.findRecord(actor, key).id);

    return [...new Set(chosen)];
  }

  private storeProjects(tokenId: number, projectIds: number[]): void {
    if (!projectIds.length) return;

    this.database
      .insert(tokenProjects)
      .values(projectIds.map((projectId) => ({ tokenId, projectId })))
      .run();
  }

  private findProjectIds(tokenId: number): number[] {
    return this.database
      .select({ projectId: tokenProjects.projectId })
      .from(tokenProjects)
      .where(eq(tokenProjects.tokenId, tokenId))
      .all()
      .map((row) => row.projectId);
  }

  private toDto(actor: Actor, row: typeof tokens.$inferSelect): TokenDto {
    const chosen = row.allProjects ? [] : this.findProjectIds(row.id);
    const keys = this.projectsService
      .listRecords(actor)
      .filter((project) => chosen.includes(project.id))
      .map((project) => project.key);

    return {
      id: row.id,
      kind: row.tokenHash === null ? 'connection' : 'token',
      name: row.name,
      role: row.role,
      createdAt: row.createdAt,
      revokedAt: row.revokedAt,
      expiresAt: row.expiresAt,
      projectAccess: { allProjects: row.allProjects, projects: keys },
    };
  }
}

function hasExpired({ expiresAt }: typeof tokens.$inferSelect): boolean {
  return expiresAt !== null && Date.parse(expiresAt) <= Date.now();
}

/** The user's own token with this id, unless it is revoked. */
function isActive(actor: Actor, tokenId: number) {
  return and(eq(tokens.id, tokenId), eq(tokens.userId, actor.userId), isNull(tokens.revokedAt));
}

function noActiveToken(): DomainError {
  return new DomainError('not_found', 'There is no active token with this id.');
}
