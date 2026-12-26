import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, gt, notExists, or } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { type Actor, requireManager } from '../common/actor.js';
import { DomainError } from '../common/errors.js';
import { containsText } from '../common/textSearch.js';
import { requireTimestamp } from '../common/timestamps.js';
import { requireText } from '../common/validation.js';
import { DATABASE, type Database } from '../database/database.module.js';
import { TicketsService } from '../tickets/tickets.service.js';
import type { CommentDto, CreateCommentDto, ImportCommentDto } from './comments.dto.js';
import { comments } from './comments.schema.js';

@Injectable()
export class CommentsService {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    private readonly ticketsService: TicketsService,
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

  /** Oldest first. The caller has checked that the actor may see the ticket. */
  listForTicket(ticketId: number): CommentDto[] {
    return this.database
      .select()
      .from(comments)
      .where(eq(comments.ticketId, ticketId))
      .orderBy(asc(comments.id))
      .all()
      .map(toDto);
  }

  /** The ids of the tickets with a comment that contains the text, in every project. */
  findTicketIdsWithText(text: string): number[] {
    return this.database
      .selectDistinct({ ticketId: comments.ticketId })
      .from(comments)
      .where(containsText(comments.body, text))
      .all()
      .map((row) => row.ticketId);
  }

  /**
   * The newest open question of each ticket that has one, by ticket id. A question is open until a
   * later comment from the user, or one from the orchestrator that resolves.
   */
  findOpenQuestions(): Map<number, CommentDto> {
    const later = alias(comments, 'later');
    const closing = this.database
      .select({ id: later.id })
      .from(later)
      .where(
        and(
          eq(later.ticketId, comments.ticketId),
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
      .where(and(eq(comments.needsUser, true), notExists(closing)))
      .orderBy(asc(comments.id))
      .all();

    return new Map(rows.map((row) => [row.ticketId, toDto(row)]));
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
