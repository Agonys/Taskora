import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, eq, inArray, type SQL } from 'drizzle-orm';
import { requireColor } from '../common/colors.js';
import { DomainError } from '../common/errors.js';
import { requireText } from '../common/validation.js';
import { DATABASE, type Database } from '../database/database.module.js';
import {
  findByName,
  isSameName,
  type LabelRecord,
  NEW_LABEL_COLORS,
  type UpdateLabelDto,
} from './labels.dto.js';
import { labels, ticketLabels } from './labels.schema.js';

/**
 * The labels of projects and of tickets. It checks no actor: callers have checked that the actor
 * may see the project, and may make the change.
 */
@Injectable()
export class LabelsService {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  /** The labels of these projects, by name. */
  list(projectIds: number[]): LabelRecord[] {
    return this.database
      .select()
      .from(labels)
      .where(inArray(labels.projectId, projectIds))
      .orderBy(asc(labels.name))
      .all();
  }

  find(id: number): LabelRecord | undefined {
    return this.database.select().from(labels).where(eq(labels.id, id)).get();
  }

  create(projectId: number, name: string, color?: string): LabelRecord {
    const existing = this.list([projectId]);
    const cleaned = requireFreeName(existing, name);

    return this.insert(projectId, cleaned, existing.length, color);
  }

  update(label: LabelRecord, input: UpdateLabelDto): LabelRecord {
    const others = this.list([label.projectId]).filter((other) => other.id !== label.id);
    // An unchanged name isn't checked: an old label may differ from another only in case.
    const renamed = input.name !== undefined && input.name.trim() !== label.name;
    const name = renamed ? requireFreeName(others, input.name ?? '') : label.name;
    const color = input.color === undefined ? label.color : requireColor(input.color);

    return this.database
      .update(labels)
      .set({ name, color })
      .where(eq(labels.id, label.id))
      .returning()
      .get();
  }

  /** Also takes it off every ticket. */
  delete(labelId: number): void {
    this.database.delete(labels).where(eq(labels.id, labelId)).run();
  }

  /** Gives the tickets of one label the other one instead, and deletes the first. */
  merge(fromId: number, intoId: number): void {
    const moved = this.database
      .select({ ticketId: ticketLabels.ticketId })
      .from(ticketLabels)
      .where(eq(ticketLabels.labelId, fromId))
      .all();
    if (moved.length) {
      this.database
        .insert(ticketLabels)
        .values(moved.map(({ ticketId }) => ({ ticketId, labelId: intoId })))
        // A ticket may have had both.
        .onConflictDoNothing()
        .run();
    }
    this.delete(fromId);
  }

  /**
   * The names the project knows these by, creating the labels it doesn't know yet. Call inside the
   * transaction that saves the ticket.
   */
  resolve(projectId: number, names: string[]): string[] {
    const known = this.list([projectId]);
    const resolved = names.map((name) => {
      const found = findByName(known, name);
      if (found) return found.name;

      const created = this.insert(projectId, name, known.length);
      known.push(created);
      return created.name;
    });

    return [...new Set(resolved)].sort();
  }

  /** The names must be ones `resolve` returned. */
  setForTicket(projectId: number, ticketId: number, names: string[]): void {
    this.database.delete(ticketLabels).where(eq(ticketLabels.ticketId, ticketId)).run();
    if (!names.length) return;

    const ids = this.database
      .select({ id: labels.id })
      .from(labels)
      .where(and(eq(labels.projectId, projectId), inArray(labels.name, names)))
      .all();
    this.database
      .insert(ticketLabels)
      .values(ids.map(({ id }) => ({ ticketId, labelId: id })))
      .run();
  }

  /** The names of each ticket's labels, sorted. */
  namesByTicket(ticketIds: number[]): Map<number, string[]> {
    const rows = this.database
      .select({ ticketId: ticketLabels.ticketId, name: labels.name })
      .from(ticketLabels)
      .innerJoin(labels, eq(labels.id, ticketLabels.labelId))
      .where(inArray(ticketLabels.ticketId, ticketIds))
      .all();
    const names = new Map<number, string[]>();
    for (const { ticketId, name } of rows) {
      names.set(ticketId, [...(names.get(ticketId) ?? []), name]);
    }
    for (const list of names.values()) list.sort();

    return names;
  }

  /** A subquery of the tickets with a label of this name, in any of the projects. */
  ticketIdsNamed(projectIds: number[], name: string) {
    const known = this.list(projectIds);
    const ids = projectIds.flatMap((projectId) => {
      const found = findByName(
        known.filter((label) => label.projectId === projectId),
        name.trim(),
      );

      return found ? [found.id] : [];
    });

    return this.database
      .select({ id: ticketLabels.ticketId })
      .from(ticketLabels)
      .where(inArray(ticketLabels.labelId, ids));
  }

  /** How many of these tickets use each label; unused labels are left out. */
  countTickets(ticketIds: SQL): Map<number, number> {
    const rows = this.database
      .select({ labelId: ticketLabels.labelId, tickets: count() })
      .from(ticketLabels)
      .where(inArray(ticketLabels.ticketId, ticketIds))
      .groupBy(ticketLabels.labelId)
      .all();

    return new Map(rows.map((row) => [row.labelId, row.tickets]));
  }

  private insert(projectId: number, name: string, known: number, color?: string): LabelRecord {
    const next = NEW_LABEL_COLORS[known % NEW_LABEL_COLORS.length] ?? NEW_LABEL_COLORS[0];

    return this.database
      .insert(labels)
      .values({ projectId, name, color: color === undefined ? next : requireColor(color) })
      .returning()
      .get();
  }
}

function requireFreeName(others: LabelRecord[], name: string): string {
  const cleaned = requireText(name, 'name');
  const taken = others.find((label) => isSameName(label.name, cleaned));
  if (taken) {
    throw new DomainError(
      'conflict',
      `The label "${taken.name}" exists already. Choose another name, or merge the two.`,
    );
  }

  return cleaned;
}
