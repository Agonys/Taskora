import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, inArray, or } from 'drizzle-orm';
import { ActivityService } from '../activity/activity.service.js';
import { type Actor, requireManager } from '../common/actor.js';
import { DomainError } from '../common/errors.js';
import { requireOneOf } from '../common/validation.js';
import { DATABASE, type Database } from '../database/database.module.js';
import type { TicketRecord } from '../tickets/tickets.dto.js';
import { TicketsService } from '../tickets/tickets.service.js';
import {
  type LinkTicketsDto,
  type ParentDto,
  RELATION_TYPES,
  type RelationDto,
  type RelationKind,
  type RelationType,
} from './relations.dto.js';
import { relations } from './relations.schema.js';

/** How a relation reads from its `from` ticket and from its `to` ticket. */
const KINDS = {
  parent: { from: 'child', to: 'parent' },
  blocks: { from: 'blocks', to: 'blocked_by' },
  related: { from: 'related', to: 'related' },
} as const satisfies Record<RelationType, { from: RelationKind; to: RelationKind }>;

interface Link {
  fromTicketId: number;
  toTicketId: number;
  type: RelationType;
}

@Injectable()
export class RelationsService {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    private readonly ticketsService: TicketsService,
    private readonly activityService: ActivityService,
  ) {}

  link(actor: Actor, input: LinkTicketsDto): void {
    requireManager(actor);
    requireOneOf(input.type, RELATION_TYPES, 'type');

    this.database.transaction(
      () => {
        if (input.remove) this.remove(actor, input);
        else this.add(actor, input);
      },
      { behavior: 'immediate' },
    );
  }

  /**
   * Leaves out links to tickets the actor has no access to. The caller has checked that the actor
   * may see this one.
   */
  listForTicket(actor: Actor, ticketId: number): RelationDto[] {
    const rows = this.database
      .select()
      .from(relations)
      .where(or(eq(relations.fromTicketId, ticketId), eq(relations.toTicketId, ticketId)))
      .orderBy(asc(relations.id))
      .all();
    const otherId = (row: Link) =>
      row.fromTicketId === ticketId ? row.toTicketId : row.fromTicketId;
    const others = this.ticketsService.findByIds(actor, rows.map(otherId));
    const byId = new Map(others.map((ticket) => [ticket.id, ticket]));

    return rows.flatMap((row) => {
      const other = byId.get(otherId(row));
      if (!other) return [];

      return {
        kind: KINDS[row.type][row.fromTicketId === ticketId ? 'from' : 'to'],
        key: other.key,
        title: other.title,
        status: other.status,
        trashed: other.deletedAt !== null,
      };
    });
  }

  /**
   * The parent of each of these tickets that has one outside the trash and within the actor's
   * access, by the child's id. The caller has checked that the actor may see the tickets.
   */
  findParents(actor: Actor, ticketIds: number[]): Map<number, ParentDto> {
    const links = this.database
      .select()
      .from(relations)
      .where(and(eq(relations.type, 'parent'), inArray(relations.toTicketId, ticketIds)))
      .all();
    const parents = this.ticketsService.findByIds(
      actor,
      links.map((link) => link.fromTicketId),
    );
    const byId = new Map(parents.map((ticket) => [ticket.id, ticket]));

    return new Map(
      links.flatMap((link) => {
        const parent = byId.get(link.fromTicketId);
        if (!parent || parent.deletedAt) return [];

        return [[link.toTicketId, { key: parent.key, title: parent.title }]];
      }),
    );
  }

  /**
   * The keys of the unfinished tickets that block each of these, by the blocked ticket's id. Done,
   * canceled and trashed tickets block nothing, and those outside the actor's access aren't named.
   * The caller has checked that the actor may see the tickets.
   */
  findOpenBlockers(actor: Actor, ticketIds: number[]): Map<number, string[]> {
    const links = this.database
      .select()
      .from(relations)
      .where(and(eq(relations.type, 'blocks'), inArray(relations.toTicketId, ticketIds)))
      .orderBy(asc(relations.id))
      .all();
    const blockers = this.ticketsService.findByIds(
      actor,
      links.map((link) => link.fromTicketId),
    );
    const byId = new Map(blockers.map((ticket) => [ticket.id, ticket]));
    const found = new Map<number, string[]>();

    for (const link of links) {
      const blocker = byId.get(link.fromTicketId);
      if (!blocker || blocker.deletedAt) continue;
      if (blocker.status === 'Done' || blocker.status === 'Canceled') continue;

      found.set(link.toTicketId, [...(found.get(link.toTicketId) ?? []), blocker.key]);
    }

    return found;
  }

  private add(actor: Actor, { from, to, type }: LinkTicketsDto): void {
    const source = this.ticketsService.findLiveRecord(actor, from);
    const target = this.ticketsService.findLiveRecord(actor, to);
    if (source.id === target.id) {
      throw new DomainError('invalid', "A ticket can't be linked to itself.");
    }

    const link = toLink(source, target, type);
    if (this.find(link)) return;
    if (type === 'parent') this.checkHasNoParent(actor, target);
    if (type !== 'related' && this.reaches(target.id, source.id, type)) {
      throw new DomainError(
        'conflict',
        `This would make a ${type} cycle: ${target.key} already leads to ${source.key}. ` +
          'Remove one of the existing links first.',
      );
    }

    this.database.insert(relations).values(link).run();
    this.recordBoth(actor, source, target, type, 'added');
  }

  // Trashed tickets can be unlinked, or a trashed parent could never be replaced.
  private remove(actor: Actor, { from, to, type }: LinkTicketsDto): void {
    const source = this.ticketsService.findChangeableRecord(actor, from);
    const target = this.ticketsService.findChangeableRecord(actor, to);
    const existing = this.find(toLink(source, target, type));
    if (!existing) {
      throw new DomainError('not_found', `There is no such link between ${from} and ${to}.`);
    }

    this.database.delete(relations).where(eq(relations.id, existing.id)).run();
    this.recordBoth(actor, source, target, type, 'removed');
  }

  private find(link: Link): { id: number } | undefined {
    return this.database
      .select({ id: relations.id })
      .from(relations)
      .where(
        and(
          eq(relations.fromTicketId, link.fromTicketId),
          eq(relations.toTicketId, link.toTicketId),
          eq(relations.type, link.type),
        ),
      )
      .get();
  }

  private checkHasNoParent(actor: Actor, ticket: TicketRecord): void {
    const link = this.database
      .select()
      .from(relations)
      .where(and(eq(relations.type, 'parent'), eq(relations.toTicketId, ticket.id)))
      .get();
    if (!link) return;

    const [parent] = this.ticketsService.findByIds(actor, [link.fromTicketId]);
    // Says nothing about a parent the actor has no access to.
    if (!parent) {
      throw new DomainError('conflict', `${ticket.key} can't be given a parent. Ask the user.`);
    }

    throw new DomainError(
      'conflict',
      `${ticket.key} already has the parent ${parent.key}. Remove that link first.`,
    );
  }

  /** Whether links of this type lead from one ticket to the other, also through trashed ones. */
  private reaches(startId: number, goalId: number, type: RelationType): boolean {
    const links = this.database.select().from(relations).where(eq(relations.type, type)).all();
    const seen = new Set([startId]);

    // A set visits what is added while looping over it.
    for (const id of seen) {
      for (const link of links) {
        if (link.fromTicketId === id) seen.add(link.toTicketId);
      }
    }

    return seen.has(goalId);
  }

  /** A link added or removed changes both of its tickets. */
  private recordBoth(
    actor: Actor,
    source: TicketRecord,
    target: TicketRecord,
    type: RelationType,
    action: 'added' | 'removed',
  ): void {
    const sides = [
      { ticket: source, value: `${KINDS[type].from} ${target.key}` },
      { ticket: target, value: `${KINDS[type].to} ${source.key}` },
    ];

    for (const { ticket, value } of sides) {
      this.activityService.record(actor, ticket.id, {
        field: 'relation',
        oldValue: action === 'removed' ? value : null,
        newValue: action === 'added' ? value : null,
      });
      this.ticketsService.markUpdated(ticket.id);
    }
  }
}

function toLink(source: TicketRecord, target: TicketRecord, type: RelationType): Link {
  // "Related" has no direction, so it is stored one way only.
  const swap = type === 'related' && source.id > target.id;

  return {
    fromTicketId: swap ? target.id : source.id,
    toTicketId: swap ? source.id : target.id,
    type,
  };
}
