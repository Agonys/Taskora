import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import { ActivityService } from '../activity/activity.service.js';
import { type Actor, requireManager } from '../common/actor.js';
import { DomainError } from '../common/errors.js';
import { ALLOW_IMPORT } from '../common/importSwitch.js';
import { requireTimestamp } from '../common/timestamps.js';
import { requireText } from '../common/validation.js';
import { DATABASE, type Database } from '../database/database.module.js';
import { TicketsService } from '../tickets/tickets.service.js';
import {
  type AttachmentDto,
  type AttachmentFileDto,
  type CreateAttachmentDto,
} from './attachments.dto.js';
import { attachments } from './attachments.schema.js';
import { detectContentType } from './contentType.js';
import { ImageOptimizerService } from './imageOptimizer.service.js';
import { UploadLimitsService } from './uploadLimits.service.js';

const LONGEST_FILE_NAME = 200;

/** Every column but the file itself. */
const METADATA = {
  id: attachments.id,
  ticketId: attachments.ticketId,
  userId: attachments.userId,
  tokenId: attachments.tokenId,
  authorRole: attachments.authorRole,
  authorName: attachments.authorName,
  fileName: attachments.fileName,
  contentType: attachments.contentType,
  size: attachments.size,
  createdAt: attachments.createdAt,
};
type Metadata = Omit<typeof attachments.$inferSelect, 'data'>;

@Injectable()
export class AttachmentsService {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    @Inject(ALLOW_IMPORT) private readonly allowImport: boolean,
    private readonly ticketsService: TicketsService,
    private readonly activityService: ActivityService,
    private readonly imageOptimizerService: ImageOptimizerService,
    private readonly uploadLimitsService: UploadLimitsService,
  ) {}

  /** Open to every role, except with an old date or author, which is importing. */
  async add(actor: Actor, key: string, input: CreateAttachmentDto): Promise<AttachmentDto> {
    const origin = this.originOf(actor, input);
    const fileName = cleanFileName(input.fileName);
    // Before the work on the image.
    const target = this.ticketsService.findLiveRecord(actor, key);
    this.uploadLimitsService.requireFileSize(target, input.data.length);
    // Before the transaction, which can't wait for anything.
    const data =
      input.optimize === false ? input.data : await this.imageOptimizerService.optimize(input.data);

    return this.database.transaction(
      () => {
        const ticket = this.ticketsService.findLiveRecord(actor, key);
        this.uploadLimitsService.requireRoom({
          ticket,
          storedBytes: data.length,
          isImport: input.createdAt !== undefined,
        });
        const row = this.database
          .insert(attachments)
          .values({
            ticketId: ticket.id,
            userId: actor.userId,
            tokenId: actor.tokenId,
            ...origin,
            fileName,
            contentType: detectContentType(data),
            size: data.length,
            data,
          })
          .returning(METADATA)
          .get();
        this.activityService.record(
          actor,
          ticket.id,
          { field: 'attachment', oldValue: null, newValue: fileName },
          origin.createdAt,
        );
        this.ticketsService.markUpdated(ticket.id, origin.createdAt);

        return toDto(row);
      },
      { behavior: 'immediate' },
    );
  }

  /** The largest file the ticket's project takes, for those about to upload one. */
  maxFileBytes(actor: Actor, key: string): number {
    return this.uploadLimitsService.maxFileBytes(this.ticketsService.findRecord(actor, key));
  }

  list(actor: Actor, key: string): AttachmentDto[] {
    return this.listForTicket(this.ticketsService.findRecord(actor, key).id);
  }

  /** Oldest first. The caller has checked that the actor may see the ticket. */
  listForTicket(ticketId: number): AttachmentDto[] {
    return this.database
      .select(METADATA)
      .from(attachments)
      .where(eq(attachments.ticketId, ticketId))
      .orderBy(asc(attachments.id))
      .all()
      .map(toDto);
  }

  /** Open to every role; also for trashed tickets. */
  get(actor: Actor, key: string, id: number): AttachmentFileDto {
    const ticket = this.ticketsService.findRecord(actor, key);
    const row = this.database.select().from(attachments).where(isOn(ticket.id, id)).get();
    if (!row) throw notFound(ticket.key, id);

    return { fileName: row.fileName, contentType: row.contentType, data: row.data };
  }

  /** For good: a deleted file can only be had back from a backup. */
  remove(actor: Actor, key: string, id: number): void {
    requireManager(actor);

    this.database.transaction(
      () => {
        const ticket = this.ticketsService.findLiveRecord(actor, key);
        const row = this.database
          .delete(attachments)
          .where(isOn(ticket.id, id))
          .returning(METADATA)
          .get();
        if (!row) throw notFound(ticket.key, id);

        this.activityService.record(actor, ticket.id, {
          field: 'attachment',
          oldValue: row.fileName,
          newValue: null,
        });
        this.ticketsService.markUpdated(ticket.id);
      },
      { behavior: 'immediate' },
    );
  }

  /** Who and when to store. Importing follows the rules of imported comments. */
  private originOf(actor: Actor, { createdAt, author }: CreateAttachmentDto) {
    if (createdAt === undefined && author === undefined) {
      return {
        authorRole: actor.role,
        authorName: actor.name,
        createdAt: new Date().toISOString(),
      };
    }

    requireManager(actor);
    if (!this.allowImport) {
      throw new DomainError(
        'forbidden',
        'An old date or author needs ALLOW_IMPORT=true. Upload without them.',
      );
    }

    return {
      authorRole: 'orchestrator' as const,
      authorName: author === undefined ? actor.name : requireText(author, 'author'),
      createdAt: requireTimestamp(createdAt ?? '', 'createdAt'),
    };
  }
}

/** The id has to belong to the ticket in the address. */
function isOn(ticketId: number, id: number) {
  return and(eq(attachments.ticketId, ticketId), eq(attachments.id, id));
}

function notFound(key: string, id: number): DomainError {
  return new DomainError('not_found', `${key} has no attachment ${id}. See get_ticket.`);
}

function cleanFileName(value: string): string {
  const printable = value.replace(/[\p{Cc}/\\]/gu, '');

  return requireText(printable, 'file name').slice(0, LONGEST_FILE_NAME);
}

function toDto(row: Metadata): AttachmentDto {
  return {
    id: row.id,
    fileName: row.fileName,
    contentType: row.contentType,
    size: row.size,
    author: { role: row.authorRole, name: row.authorName },
    createdAt: row.createdAt,
  };
}
