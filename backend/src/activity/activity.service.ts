import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, eq, gte, inArray, isNotNull, type SQLWrapper } from 'drizzle-orm';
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

  /**
   * How many files were added to these tickets since then. Counted here, because a deleted file
   * leaves its entry behind. An imported one is dated when it was first added, not when imported.
   */
  countUploads(ticketIds: SQLWrapper, since: string): number {
    const row = this.database
      .select({ uploads: count() })
      .from(activity)
      .where(
        and(
          inArray(activity.ticketId, ticketIds),
          eq(activity.field, 'attachment'),
          isNotNull(activity.newValue),
          gte(activity.createdAt, since),
        ),
      )
      .get();

    return row?.uploads ?? 0;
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
