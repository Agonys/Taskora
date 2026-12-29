import { Inject, Injectable } from '@nestjs/common';
import { count, eq, inArray, sum } from 'drizzle-orm';
import { ActivityService } from '../activity/activity.service.js';
import type { Actor } from '../common/actor.js';
import { DomainError } from '../common/errors.js';
import { DATABASE, type Database } from '../database/database.module.js';
import { ProjectsService } from '../projects/projects.service.js';
import { TicketsService } from '../tickets/tickets.service.js';
import { attachments, uploadLimits } from './attachments.schema.js';
import {
  DEFAULT_UPLOAD_LIMITS,
  formatBytes,
  LARGEST_MAX_FILE_BYTES,
  type ProjectUploadLimitsDto,
  UPLOAD_WINDOW_MINUTES,
  type UploadLimitsDto,
  type UploadUsageDto,
} from './uploadLimits.dto.js';

/** Ends every refusal that only a changed limit would lift. */
const RAISE = 'The user can raise this limit on the Projects page.';

/** An upload about to be stored. `storedBytes` is what it takes after compressing. */
export interface UploadCheck {
  ticket: { id: number; key: string; projectId: number };
  storedBytes: number;
  isImport: boolean;
}

@Injectable()
export class UploadLimitsService {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    private readonly projectsService: ProjectsService,
    private readonly ticketsService: TicketsService,
    private readonly activityService: ActivityService,
  ) {}

  get(actor: Actor, projectKey: string): ProjectUploadLimitsDto {
    const project = this.projectsService.findRecord(actor, projectKey);

    return {
      limits: this.limitsOf(project.id),
      usage: this.usageOf(project.id),
      defaults: DEFAULT_UPLOAD_LIMITS,
      largestMaxFileBytes: LARGEST_MAX_FILE_BYTES,
    };
  }

  /** Only the user: a limit an agent could lift would not stop it. */
  set(actor: Actor, projectKey: string, limits: UploadLimitsDto): ProjectUploadLimitsDto {
    if (actor.role !== 'user') {
      throw new DomainError('forbidden', 'Only the user changes upload limits, in the web page.');
    }
    requireValidLimits(limits);
    const project = this.projectsService.findActiveRecord(actor, projectKey);
    this.database
      .insert(uploadLimits)
      .values({ projectId: project.id, ...limits })
      .onConflictDoUpdate({ target: uploadLimits.projectId, set: limits })
      .run();

    return this.get(actor, project.key);
  }

  /** The caller has checked that the actor may see the ticket. */
  maxFileBytes(ticket: { projectId: number }): number {
    return this.limitsOf(ticket.projectId).maxFileBytes;
  }

  requireFileSize(ticket: { key: string; projectId: number }, bytes: number): void {
    const max = this.maxFileBytes(ticket);
    if (bytes <= max) return;

    throw new DomainError(
      'too_large',
      `The file is over the largest file size of ${projectOf(ticket.key)}, ${formatBytes(max)}. ` +
        `Send a smaller one. ${RAISE}`,
    );
  }

  /**
   * The limits that depend on what is already stored. Call inside the transaction that stores the
   * file, so that two uploads at once can't both take the last place.
   */
  requireRoom({ ticket, storedBytes, isImport }: UploadCheck): void {
    const limits = this.limitsOf(ticket.projectId);
    const project = projectOf(ticket.key);
    const { storageBytes, recentUploads } = this.usageOf(ticket.projectId);

    // An import brings many old files at once, and is switched on by hand.
    if (!isImport && recentUploads >= limits.uploadsPerWindow) {
      throw new DomainError(
        'too_many',
        `${project} takes at most ${String(limits.uploadsPerWindow)} uploads per ` +
          `${String(UPLOAD_WINDOW_MINUTES)} minutes, and that many were made. ` +
          `Wait a few minutes. ${RAISE}`,
      );
    }
    if (this.countFiles(ticket.id) >= limits.maxFilesPerTicket) {
      throw new DomainError(
        'conflict',
        `${ticket.key} is at the limit of files per ticket, ` +
          `${String(limits.maxFilesPerTicket)}. Delete one first. ${RAISE}`,
      );
    }
    if (storageBytes + storedBytes > limits.maxStorageBytes) {
      throw new DomainError(
        'too_large',
        `The file doesn't fit in the total storage of ${project}, ` +
          `${formatBytes(limits.maxStorageBytes)}, of which ${formatBytes(storageBytes)} is used. ` +
          `Delete files first. ${RAISE}`,
      );
    }
  }

  private limitsOf(projectId: number): UploadLimitsDto {
    const row = this.database
      .select()
      .from(uploadLimits)
      .where(eq(uploadLimits.projectId, projectId))
      .get();
    if (!row) return DEFAULT_UPLOAD_LIMITS;

    const { maxFileBytes, uploadsPerWindow, maxFilesPerTicket, maxStorageBytes } = row;
    return { maxFileBytes, uploadsPerWindow, maxFilesPerTicket, maxStorageBytes };
  }

  private usageOf(projectId: number): UploadUsageDto {
    const ticketIds = this.ticketsService.idsInProject(projectId);
    const stored = this.database
      .select({ bytes: sum(attachments.size) })
      .from(attachments)
      .where(inArray(attachments.ticketId, ticketIds))
      .get();
    const since = new Date(Date.now() - UPLOAD_WINDOW_MINUTES * 60_000).toISOString();

    return {
      storageBytes: Number(stored?.bytes ?? 0),
      recentUploads: this.activityService.countUploads(ticketIds, since),
    };
  }

  private countFiles(ticketId: number): number {
    const row = this.database
      .select({ files: count() })
      .from(attachments)
      .where(eq(attachments.ticketId, ticketId))
      .get();

    return row?.files ?? 0;
  }
}

/** A ticket's key starts with its project's. */
function projectOf(ticketKey: string): string {
  return ticketKey.slice(0, ticketKey.lastIndexOf('-'));
}

function requireValidLimits(limits: UploadLimitsDto): void {
  for (const [name, value] of Object.entries(limits)) {
    if (!Number.isSafeInteger(value) || value < 1) {
      throw new DomainError('invalid', `Give a whole number of at least 1 as ${name}.`);
    }
  }
  if (limits.maxFileBytes > LARGEST_MAX_FILE_BYTES) {
    throw new DomainError(
      'invalid',
      `The largest file size can be at most ${formatBytes(LARGEST_MAX_FILE_BYTES)}.`,
    );
  }
}
