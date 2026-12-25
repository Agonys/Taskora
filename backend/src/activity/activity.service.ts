import { Inject, Injectable } from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';
import type { Actor } from '../common/actor.js';
import { DATABASE, type Database } from '../database/database.module.js';
import type { ActivityChange, ActivityDto } from './activity.dto.js';
import { activity } from './activity.schema.js';

@Injectable()
export class ActivityService {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  /** Call inside the transaction that makes the change, so neither is saved without the other. */
  record(
    actor: Actor,
    ticketId: number,
    change: ActivityChange,
    createdAt = new Date().toISOString(),
  ): void {
    this.database
      .insert(activity)
      .values({
        ticketId,
        userId: actor.userId,
        tokenId: actor.tokenId,
        authorRole: actor.role,
        authorName: actor.name,
        ...change,
        createdAt,
      })
      .run();
  }

  /** Oldest first. The caller has checked that the actor may see the ticket. */
  listForTicket(ticketId: number): ActivityDto[] {
    const rows = this.database
      .select()
      .from(activity)
      .where(eq(activity.ticketId, ticketId))
      .orderBy(asc(activity.id))
      .all();

    return rows.map((row) => ({
      field: row.field,
      oldValue: row.oldValue,
      newValue: row.newValue,
      author: { role: row.authorRole, name: row.authorName },
      createdAt: row.createdAt,
    }));
  }
}
