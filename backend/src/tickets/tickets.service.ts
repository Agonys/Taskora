import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { ActivityService } from '../activity/activity.service.js';
import { type Actor, requireManager } from '../common/actor.js';
import { DomainError } from '../common/errors.js';
import { DATABASE, type Database } from '../database/database.module.js';
import type { ProjectRecord } from '../projects/projects.dto.js';
import { ProjectsService } from '../projects/projects.service.js';
import { withPartialChanges } from './partialChanges.js';
import { datesForStatus, listChanges } from './ticketChanges.js';
import { cleanFields } from './ticketFields.js';
import { importedDates, requireTicketNumber } from './ticketImport.js';
import { checkLimit, checkOffset, searchCondition, searchOrder } from './ticketSearch.js';
import type {
  CreateTicketDto,
  ImportTicketDto,
  TicketDto,
  TicketRecord,
  TicketSearch,
  UpdateTicketDto,
} from './tickets.dto.js';
import { tickets } from './tickets.schema.js';

@Injectable()
export class TicketsService {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    private readonly projectsService: ProjectsService,
    private readonly activityService: ActivityService,
  ) {}

  create(actor: Actor, input: CreateTicketDto): TicketDto {
    requireManager(actor);

    const fields = cleanNewTicket(input);

    return this.write(() => {
      const project = this.projectsService.findActiveRecord(actor, input.project);
      const number = this.projectsService.takeTicketNumber(project.id);
      const now = new Date().toISOString();

      return this.insert(actor, project, number, {
        ...fields,
        ...datesForStatus(fields.status, { startedAt: null, completedAt: null }, now),
        createdAt: now,
        updatedAt: now,
      });
    });
  }

  /** For porting from another tracker: the number and the dates come from the caller. */
  importTicket(actor: Actor, input: ImportTicketDto): TicketDto {
    requireManager(actor);

    const fields = cleanNewTicket(input);
    const dates = importedDates(input, fields.status);
    const wanted = input.number === undefined ? undefined : requireTicketNumber(input.number);

    return this.write(() => {
      const project = this.projectsService.findActiveRecord(actor, input.project);
      const number =
        wanted === undefined
          ? this.projectsService.takeTicketNumber(project.id)
          : this.claimNumber(project, wanted);

      return this.insert(actor, project, number, { ...fields, ...dates });
    });
  }

  update(actor: Actor, key: string, input: UpdateTicketDto): TicketDto {
    requireManager(actor);

    return this.write(() => {
      const ticket = this.findLiveRecord(actor, key);
      const fields = cleanFields(withPartialChanges(ticket, input));
      const changes = listChanges(ticket, fields);
      if (!changes.length) return toDto(ticket);

      const changesText = changes.some(({ field }) => field === 'title' || field === 'description');
      // An append replaces nobody's text, so only the other text changes need the version.
      const replacesText = changes.some(
        ({ field }) =>
          field === 'title' || (field === 'description' && input.description !== undefined),
      );
      if (replacesText && input.version !== ticket.version) {
        throw new DomainError(
          'conflict',
          `Changing the title or description of ${ticket.key} needs its current version. ` +
            'Read the ticket again, then send your change with that version.',
        );
      }

      const now = new Date().toISOString();
      const row = this.database
        .update(tickets)
        .set({
          ...fields,
          ...(fields.status && datesForStatus(fields.status, ticket, now)),
          version: changesText ? ticket.version + 1 : ticket.version,
          updatedAt: now,
        })
        .where(eq(tickets.id, ticket.id))
        .returning()
        .get();
      for (const change of changes) this.activityService.record(actor, ticket.id, change);

      return toDto(row);
    });
  }

  trash(actor: Actor, key: string): TicketDto {
    requireManager(actor);

    return this.write(() => {
      const ticket = this.findLiveRecord(actor, key);

      return this.setDeletedAt(actor, ticket, new Date().toISOString());
    });
  }

  restore(actor: Actor, key: string): TicketDto {
    requireManager(actor);

    return this.write(() => {
      const ticket = this.findChangeableRecord(actor, key);
      if (!ticket.deletedAt) {
        throw new DomainError('conflict', `${ticket.key} isn't in the trash.`);
      }

      return this.setDeletedAt(actor, ticket, null);
    });
  }

  /** Open to every role; also finds trashed tickets. */
  get(actor: Actor, key: string): TicketDto {
    return toDto(this.findRecord(actor, key));
  }

  /**
   * The ids of a project's tickets, trashed ones included, as a subquery for another feature's
   * query. The caller has checked that the actor may see the project.
   */
  idsInProject(projectId: number) {
    return this.database
      .select({ id: tickets.id })
      .from(tickets)
      .where(eq(tickets.projectId, projectId));
  }

  /** Also finds trashed tickets. */
  findRecord(actor: Actor, key: string): TicketRecord {
    const row = this.database
      .select()
      .from(tickets)
      .where(eq(tickets.key, key.toUpperCase()))
      .get();
    const owned = this.projectsService.listRecords(actor);
    if (!row || !owned.some((project) => project.id === row.projectId)) {
      throw new DomainError('not_found', `There is no ticket ${key}. See list_tickets.`);
    }

    return row;
  }

  /**
   * For changes, which an archived project refuses. Also finds trashed tickets. Call inside the
   * transaction that makes the change.
   */
  findChangeableRecord(actor: Actor, key: string): TicketRecord {
    const ticket = this.findRecord(actor, key);
    // A ticket's key starts with its project's, which never changes.
    this.projectsService.findActiveRecord(actor, ticket.key.slice(0, ticket.key.lastIndexOf('-')));

    return ticket;
  }

  /** As `findChangeableRecord`, for changes that a trashed ticket refuses too. */
  findLiveRecord(actor: Actor, key: string): TicketRecord {
    const ticket = this.findChangeableRecord(actor, key);
    if (ticket.deletedAt) {
      throw new DomainError('conflict', `${ticket.key} is in the trash. Restore it first.`);
    }

    return ticket;
  }

  /**
   * For changes to what hangs on a ticket, such as comments: moves `updatedAt` to when the change
   * was made, which for an import is in the past, so never backwards. Call inside the transaction
   * that makes the change.
   */
  markUpdated(ticketId: number, at = new Date().toISOString()): void {
    this.database
      .update(tickets)
      .set({ updatedAt: sql`max(${tickets.updatedAt}, ${at})` })
      .where(eq(tickets.id, ticketId))
      .run();
  }

  /** Last changed first unless sorted otherwise. The caller passes only projects the actor has access to. */
  search(search: TicketSearch): TicketRecord[] {
    const query = this.database
      .select()
      .from(tickets)
      .where(searchCondition(search))
      .orderBy(...searchOrder(search))
      .$dynamic();
    if (search.limit != null) {
      query.limit(checkLimit(search.limit)).offset(checkOffset(search.offset ?? 0));
    }

    return query.all();
  }

  /** Those of these tickets that are in a project the actor has access to. */
  findByIds(actor: Actor, ids: number[]): TicketRecord[] {
    const projectIds = this.projectsService.listRecords(actor).map((project) => project.id);

    return this.database
      .select()
      .from(tickets)
      .where(and(inArray(tickets.id, ids), inArray(tickets.projectId, projectIds)))
      .all();
  }

  private setDeletedAt(actor: Actor, ticket: TicketRecord, deletedAt: string | null): TicketDto {
    const row = this.database
      .update(tickets)
      .set({ deletedAt, updatedAt: new Date().toISOString() })
      .where(eq(tickets.id, ticket.id))
      .returning()
      .get();
    this.activityService.record(actor, ticket.id, {
      field: 'deletedAt',
      oldValue: ticket.deletedAt,
      newValue: deletedAt,
    });

    return toDto(row);
  }

  private claimNumber(project: ProjectRecord, number: number): number {
    const key = `${project.key}-${number}`;
    // By key, which also finds a trashed ticket: its number stays taken.
    const taken = this.database.select().from(tickets).where(eq(tickets.key, key)).get();
    if (taken) {
      const where = taken.deletedAt ? ' by a ticket in the trash' : '';
      throw new DomainError('conflict', `${key} is taken${where}. Choose another number.`);
    }
    this.projectsService.skipTicketNumber(project.id, number);

    return number;
  }

  /** Call inside a write. The "created" history entry has the ticket's own date. */
  private insert(
    actor: Actor,
    project: ProjectRecord,
    number: number,
    values: NewTicket,
  ): TicketDto {
    const row = this.database
      .insert(tickets)
      .values({ ...values, projectId: project.id, number, key: `${project.key}-${number}` })
      .returning()
      .get();
    this.activityService.record(
      actor,
      row.id,
      { field: 'created', oldValue: null, newValue: row.key },
      row.createdAt,
    );

    return toDto(row);
  }

  // There is one connection, so other services' queries made meanwhile are part of the
  // transaction. `immediate` locks before reading, so nothing changes between check and write.
  private write<T>(change: () => T): T {
    return this.database.transaction(change, { behavior: 'immediate' });
  }
}

type NewTicket = Omit<typeof tickets.$inferInsert, 'projectId' | 'number' | 'key'>;

/** The checked fields of a new ticket, with what is left out filled in. */
function cleanNewTicket(input: CreateTicketDto) {
  const fields = cleanFields(input);
  // `cleanFields` refuses an empty title; this also refuses a missing one.
  if (!fields.title) throw new DomainError('invalid', 'Give a title.');

  return {
    description: '',
    priority: 'none' as const,
    labels: [],
    ...fields,
    title: fields.title,
    status: fields.status ?? 'Backlog',
  };
}

/** Picks the public fields, so ids never reach a caller. */
function toDto(row: typeof tickets.$inferSelect | TicketRecord): TicketDto {
  return {
    key: row.key,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    labels: row.labels,
    dueDate: row.dueDate,
    branch: row.branch,
    threadLink: row.threadLink,
    version: row.version,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    startedAt: row.startedAt,
    completedAt: row.completedAt,
    deletedAt: row.deletedAt,
  };
}
