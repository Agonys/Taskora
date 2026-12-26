import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, eq, gt, isNull, notExists, or } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { type Actor, requireManager } from '../common/actor.js';
import { DomainError } from '../common/errors.js';
import { containsText } from '../common/textSearch.js';
import { requireTimestamp } from '../common/timestamps.js';
import { requireText } from '../common/validation.js';
import { ActivityService } from '../activity/activity.service.js';
import { DATABASE, type Database } from '../database/database.module.js';
import { TicketsService } from '../tickets/tickets.service.js';
import type { CommentDto, CreateCommentDto, ImportCommentDto } from './comments.dto.js';
import { comments } from './comments.schema.js';

@Injectable()
export class CommentsService {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    private readonly ticketsService: TicketsService,
    private readonly activityService: ActivityService,
  ) {}

  /** Open to every role. */
  add(actor: Actor, key: string, input: CreateCommentDto): CommentDto {
    if (input.resolves && actor.role === 'worker') {
      throw new DomainError(
        'forbidden',
        'Workers can\'t resolve questions. Send the comment without "resolves".',
      );
    }

    return this.insert(actor, key, {
      authorRole: actor.role,
      authorName: actor.name,
      body: requireText(input.body, 'body'),
      needsUser: input.needsUser ?? false,
      resolves: input.resolves ?? false,
      createdAt: new Date().toISOString(),
    });
  }

  /**
   * For porting from another tracker, oldest first, as comments are ordered by insert id. It
   * neither opens nor closes a question.
   */
  importComment(actor: Actor, key: string, input: ImportCommentDto): CommentDto {
    requireManager(actor);

    const createdAt = requireTimestamp(input.createdAt, 'createdAt');
    const authorName =
      input.author === undefined ? actor.name : requireText(input.author, 'author');
    return this.insert(actor, key, {
      // Never `user`, whose comments close questions.
      authorRole: 'orchestrator',
      authorName,
      body: requireText(input.body, 'body'),
      needsUser: false,
      resolves: false,
      createdAt,
    });
  }

  /** Changes the text only, so an open question stays open. */
  edit(actor: Actor, key: string, id: number, body: string): CommentDto {
    const newBody = requireText(body, 'body');

    return this.database.transaction(
      () => {
        const { ticket, comment } = this.findOwnRecord(actor, key, id);
        if (comment.body === newBody) return toDto(comment);

        const row = this.database
          .update(comments)
          .set({ body: newBody })
          .where(eq(comments.id, id))
          .returning()
          .get();
        this.recordChange(actor, ticket.id, 'edited');

        return toDto(row);
      },
      { behavior: 'immediate' },
    );
  }

  /** Hides the comment everywhere; it stays stored. */
  delete(actor: Actor, key: string, id: number): void {
    this.database.transaction(
      () => {
        const { ticket } = this.findOwnRecord(actor, key, id);
        this.database
          .update(comments)
          .set({ deletedAt: new Date().toISOString() })
          .where(eq(comments.id, id))
          .run();
        this.recordChange(actor, ticket.id, 'deleted');
      },
      { behavior: 'immediate' },
    );
  }

  /** Oldest first. The caller has checked that the actor may see the ticket. */
  listForTicket(ticketId: number): CommentDto[] {
    return this.database
      .select()
      .from(comments)
      .where(and(eq(comments.ticketId, ticketId), isNull(comments.deletedAt)))
      .orderBy(asc(comments.id))
      .all()
      .map(toDto);
  }

  /** How many comments the ticket has had, deleted ones included. */
  countInTotal(ticketId: number): number {
    const row = this.database
      .select({ total: count() })
      .from(comments)
      .where(eq(comments.ticketId, ticketId))
      .get();

    return row?.total ?? 0;
  }

  /** The ids of the tickets with a comment that contains the text, in every project. */
  findTicketIdsWithText(text: string): number[] {
    return this.database
      .selectDistinct({ ticketId: comments.ticketId })
      .from(comments)
      .where(and(isNull(comments.deletedAt), containsText(comments.body, text)))
      .all()
      .map((row) => row.ticketId);
  }

  /**
   * The newest open question of each ticket that has one, by ticket id. A question is open until a
   * later comment from the user, or one from the orchestrator that resolves. A deleted comment
   * neither asks nor answers.
   */
  findOpenQuestions(): Map<number, CommentDto> {
    const later = alias(comments, 'later');
    const closing = this.database
      .select({ id: later.id })
      .from(later)
      .where(
        and(
          eq(later.ticketId, comments.ticketId),
          isNull(later.deletedAt),
          gt(later.id, comments.id),
          or(
            eq(later.authorRole, 'user'),
            and(eq(later.authorRole, 'orchestrator'), eq(later.resolves, true)),
          ),
        ),
      );
    const rows = this.database
      .select()
      .from(comments)
      .where(and(eq(comments.needsUser, true), isNull(comments.deletedAt), notExists(closing)))
      .orderBy(asc(comments.id))
      .all();

    return new Map(rows.map((row) => [row.ticketId, toDto(row)]));
  }

  /**
   * A comment the actor may change: their own, or any for the user. Call inside the transaction
   * that makes the change.
   */
  private findOwnRecord(actor: Actor, key: string, id: number) {
    const ticket = this.ticketsService.findLiveRecord(actor, key);
    const comment = this.database
      .select()
      .from(comments)
      .where(and(eq(comments.id, id), eq(comments.ticketId, ticket.id), isNull(comments.deletedAt)))
      .get();
    if (!comment) {
      throw new DomainError(
        'not_found',
        `${ticket.key} has no comment ${id}. See get_ticket with comments.`,
      );
    }
    if (actor.role !== 'user' && !isWrittenBy(comment, actor)) {
      throw new DomainError(
        'forbidden',
        `Comment ${id} isn't yours: only its author and the user can change it. ` +
          'Add a new comment instead.',
      );
    }

    return { ticket, comment };
  }

  private recordChange(actor: Actor, ticketId: number, change: 'edited' | 'deleted'): void {
    // Without the text, so that a deleted comment can't be read from the history.
    this.activityService.record(actor, ticketId, {
      field: 'comment',
      oldValue: null,
      newValue: change,
    });
    this.ticketsService.markUpdated(ticketId);
  }

  private insert(actor: Actor, key: string, values: NewComment): CommentDto {
    return this.database.transaction(
      () => {
        const ticket = this.ticketsService.findLiveRecord(actor, key);
        const row = this.database
          .insert(comments)
          .values({
            ...values,
            ticketId: ticket.id,
            userId: actor.userId,
            tokenId: actor.tokenId,
          })
          .returning()
          .get();
        this.ticketsService.markUpdated(ticket.id, row.createdAt);

        return toDto(row);
      },
      { behavior: 'immediate' },
    );
  }
}

type NewComment = Omit<typeof comments.$inferInsert, 'ticketId' | 'userId' | 'tokenId'>;

// By token, not only by name: several tokens may share one. The name sets apart comments that the
// token imported for somebody else.
function isWrittenBy(comment: typeof comments.$inferSelect, actor: Actor): boolean {
  return (
    comment.tokenId === actor.tokenId &&
    comment.userId === actor.userId &&
    comment.authorRole === actor.role &&
    comment.authorName === actor.name
  );
}

function toDto(row: typeof comments.$inferSelect): CommentDto {
  return {
    id: row.id,
    author: { role: row.authorRole, name: row.authorName },
    body: row.body,
    needsUser: row.needsUser,
    resolves: row.resolves,
    createdAt: row.createdAt,
  };
}
