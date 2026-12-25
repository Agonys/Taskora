import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, sql } from 'drizzle-orm';
import { type Actor, requireManager } from '../common/actor.js';
import { DomainError } from '../common/errors.js';
import { requireText } from '../common/validation.js';
import { DATABASE, type Database } from '../database/database.module.js';
import type {
  CreateProjectDto,
  ProjectDto,
  ProjectRecord,
  UpdateProjectDto,
} from './projects.dto.js';
import { projects } from './projects.schema.js';

const KEY_PREFIX = /^[A-Z][A-Z0-9]{0,9}$/;

@Injectable()
export class ProjectsService {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  /** All of the user's projects, archived ones included. */
  list(actor: Actor): ProjectDto[] {
    return this.listRecords(actor).map(toDto);
  }

  listRecords(actor: Actor): ProjectRecord[] {
    return this.database
      .select()
      .from(projects)
      .where(eq(projects.userId, actor.userId))
      .orderBy(asc(projects.keyPrefix))
      .all()
      .map(toRecord);
  }

  create(actor: Actor, input: CreateProjectDto): ProjectDto {
    requireManager(actor);

    const name = requireText(input.name, 'name');
    const keyPrefix = input.keyPrefix.trim().toUpperCase();
    if (!KEY_PREFIX.test(keyPrefix)) {
      throw new DomainError(
        'invalid',
        'Use 1 to 10 letters or digits as key prefix, starting with a letter, such as BIL.',
      );
    }
    if (this.database.select().from(projects).where(eq(projects.keyPrefix, keyPrefix)).get()) {
      throw new DomainError('conflict', `The prefix ${keyPrefix} is taken. Choose another.`);
    }

    const row = this.database
      .insert(projects)
      .values({ userId: actor.userId, name, keyPrefix, createdAt: new Date().toISOString() })
      .returning()
      .get();

    return toDto(toRecord(row));
  }

  update(actor: Actor, key: string, input: UpdateProjectDto): ProjectDto {
    requireManager(actor);

    const project = this.findRecord(actor, key);
    const name = input.name === undefined ? project.name : requireText(input.name, 'name');
    const archived = input.archived ?? project.archived;
    this.database.update(projects).set({ name, archived }).where(eq(projects.id, project.id)).run();

    return { key: project.key, name, archived };
  }

  findRecord(actor: Actor, key: string): ProjectRecord {
    const row = this.database
      .select()
      .from(projects)
      .where(and(eq(projects.keyPrefix, key.toUpperCase()), eq(projects.userId, actor.userId)))
      .get();
    if (!row) {
      throw new DomainError('not_found', `There is no project ${key}. See list_projects.`);
    }

    return toRecord(row);
  }

  /**
   * For changes to a project's tickets, which an archived project refuses. Call inside the
   * transaction that makes the change.
   */
  findActiveRecord(actor: Actor, key: string): ProjectRecord {
    const project = this.findRecord(actor, key);
    if (project.archived) {
      throw new DomainError(
        'conflict',
        `The project ${project.key} is archived, so its tickets can't be changed. ` +
          'Unarchive it first.',
      );
    }

    return project;
  }

  /** Call inside the transaction that creates the ticket. */
  takeTicketNumber(projectId: number): number {
    const row = this.database
      .update(projects)
      .set({ nextTicketNumber: sql`${projects.nextTicketNumber} + 1` })
      .where(eq(projects.id, projectId))
      .returning({ next: projects.nextTicketNumber })
      .get();

    return row.next - 1;
  }

  /**
   * For an imported ticket that brings its own number: later tickets count on after it. Call
   * inside the transaction that creates the ticket.
   */
  skipTicketNumber(projectId: number, number: number): void {
    this.database
      .update(projects)
      .set({ nextTicketNumber: sql`max(${projects.nextTicketNumber}, ${number + 1})` })
      .where(eq(projects.id, projectId))
      .run();
  }
}

function toRecord(row: typeof projects.$inferSelect): ProjectRecord {
  return { id: row.id, key: row.keyPrefix, name: row.name, archived: row.archived };
}

function toDto({ key, name, archived }: ProjectRecord): ProjectDto {
  return { key, name, archived };
}
