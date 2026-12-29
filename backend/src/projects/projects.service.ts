import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { type Actor, requireManager } from '../common/actor.js';
import { requireColor } from '../common/colors.js';
import { DomainError } from '../common/errors.js';
import { requireText } from '../common/validation.js';
import { DATABASE, type Database } from '../database/database.module.js';
import {
  type CreateProjectDto,
  IMAGE_ICON,
  type ProjectDto,
  type ProjectRecord,
  type UpdateProjectDto,
} from './projects.dto.js';
import { toIconImage } from './iconImage.js';
import { requireIcon } from './projectLook.js';
import { projectIcons, projects } from './projects.schema.js';

const KEY_PREFIX = /^[A-Z][A-Z0-9]{0,9}$/;
const LOOK = 'color and icon';

@Injectable()
export class ProjectsService {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  /** All projects the actor has access to, archived ones included. */
  list(actor: Actor): ProjectDto[] {
    return this.listRecords(actor).map(toDto);
  }

  listRecords(actor: Actor): ProjectRecord[] {
    return this.selectProjects()
      .where(visibleTo(actor))
      .orderBy(asc(projects.keyPrefix))
      .all()
      .map(toRecord);
  }

  create(actor: Actor, input: CreateProjectDto): ProjectDto {
    requireProjectCreator(actor);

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

    const color = input.color === undefined ? null : requireColor(input.color);

    const row = this.database
      .insert(projects)
      .values({
        userId: actor.userId,
        name,
        keyPrefix,
        color,
        createdAt: new Date().toISOString(),
      })
      .returning()
      .get();

    return toDto(toRecord({ project: row, image: null }));
  }

  update(actor: Actor, key: string, input: UpdateProjectDto): ProjectDto {
    requireManager(actor);

    const project = this.findRecord(actor, key);
    const name = this.cleanName(project, input);
    const archived = input.archived ?? project.archived;
    const changes = { name, archived, ...this.cleanLook(project, input) };
    this.database.update(projects).set(changes).where(eq(projects.id, project.id)).run();

    return toDto({ ...project, ...changes });
  }

  private cleanName(project: ProjectRecord, { name }: UpdateProjectDto): string {
    if (name === undefined) return project.name;
    requireUnlocked(project, 'name');

    return requireText(name, 'name');
  }

  /** The color and icon to change, checked; the ones left out stay left out. */
  private cleanLook(project: ProjectRecord, { color, icon }: UpdateProjectDto) {
    if (color === undefined && icon === undefined) return {};
    requireUnlocked(project, LOOK);
    if (icon === IMAGE_ICON && !project.iconImage) {
      throw new DomainError('invalid', `Upload an image for ${project.key} first.`);
    }

    return {
      ...(color !== undefined && { color: color === null ? null : requireColor(color) }),
      ...(icon !== undefined && { icon: icon === null ? null : requireIcon(icon) }),
    };
  }

  /** Stores the image and makes it the project's icon. */
  async uploadIcon(actor: Actor, key: string, data: Buffer): Promise<ProjectDto> {
    requireManager(actor);
    // Before the work on the image, and again when it is stored.
    requireUnlocked(this.findRecord(actor, key), LOOK);
    const image = await toIconImage(data);

    return this.database.transaction(() => {
      const project = this.findRecord(actor, key);
      requireUnlocked(project, LOOK);
      const stored = { ...image, updatedAt: new Date().toISOString() };
      this.database
        .insert(projectIcons)
        .values({ projectId: project.id, ...stored })
        .onConflictDoUpdate({ target: projectIcons.projectId, set: stored })
        .run();
      this.database
        .update(projects)
        .set({ icon: IMAGE_ICON })
        .where(eq(projects.id, project.id))
        .run();

      return toDto(this.findRecord(actor, key));
    });
  }

  /** The uploaded image, as a PNG. */
  iconImage(actor: Actor, key: string): Buffer {
    const project = this.findRecord(actor, key);
    const row = this.database
      .select({ png: projectIcons.png })
      .from(projectIcons)
      .where(eq(projectIcons.projectId, project.id))
      .get();
    if (!row) throw new DomainError('not_found', `${project.key} has no uploaded image.`);

    return row.png;
  }

  private selectProjects() {
    return this.database
      .select({
        project: projects,
        image: { tinted: projectIcons.tinted, updatedAt: projectIcons.updatedAt },
      })
      .from(projects)
      .leftJoin(projectIcons, eq(projectIcons.projectId, projects.id));
  }

  findRecord(actor: Actor, key: string): ProjectRecord {
    const row = this.selectProjects()
      .where(and(eq(projects.keyPrefix, key.toUpperCase()), visibleTo(actor)))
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

interface ProjectRow {
  project: typeof projects.$inferSelect;
  image: { tinted: boolean; updatedAt: string } | null;
}

/**
 * The security boundary between projects: every look-up of a project for an actor goes through it,
 * and tickets and what hangs on them are reached through their project.
 */
function visibleTo({ userId, projectAccess }: Actor) {
  return and(
    eq(projects.userId, userId),
    projectAccess === 'all' ? undefined : inArray(projects.id, [...projectAccess]),
  );
}

/** Unlike other changes to projects, not even the orchestrator may do this. */
function requireProjectCreator({ role }: Actor): void {
  if (role === 'user') return;

  throw new DomainError(
    'forbidden',
    'Only the user creates projects, in the web page. Ask the user.',
  );
}

function requireUnlocked({ key, archived }: ProjectRecord, what: 'name' | typeof LOOK): void {
  if (!archived) return;

  throw new DomainError(
    'conflict',
    `The project ${key} is archived, so its ${what} can't be changed. Unarchive it first.`,
  );
}

function toRecord({ project, image }: ProjectRow): ProjectRecord {
  const { id, keyPrefix: key, name, archived, color, icon } = project;
  const iconImage = image && {
    url: `/api/projects/${key}/icon?v=${encodeURIComponent(image.updatedAt)}`,
    tinted: image.tinted,
  };

  return { id, key, name, archived, color, icon, iconImage };
}

function toDto({ key, name, archived, color, icon, iconImage }: ProjectRecord): ProjectDto {
  return { key, name, archived, color, icon, iconImage };
}
