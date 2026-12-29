import { Injectable } from '@nestjs/common';
import type { ActivityDto } from '../activity/activity.dto.js';
import { ActivityService } from '../activity/activity.service.js';
import { AttachmentsService } from '../attachments/attachments.service.js';
import { CommentsService } from '../comments/comments.service.js';
import type { Actor } from '../common/actor.js';
import { ProjectsService } from '../projects/projects.service.js';
import { RelationsService } from '../relations/relations.service.js';
import { DEFAULT_TICKET_LIMIT, type TicketRecord } from '../tickets/tickets.dto.js';
import { TicketsService } from '../tickets/tickets.service.js';
import { WaitingService } from '../waiting/waiting.service.js';
import type {
  GetTicketDto,
  ListedTicketDto,
  ListPageDto,
  ListTicketsDto,
  TicketDetailDto,
  TicketPageDto,
} from './ticket-views.dto.js';

/**
 * Reading tickets together with what belongs to them, open to every role. It is apart from
 * `tickets` because comments and relations depend on that.
 */
@Injectable()
export class TicketViewsService {
  constructor(
    private readonly projectsService: ProjectsService,
    private readonly ticketsService: TicketsService,
    private readonly commentsService: CommentsService,
    private readonly relationsService: RelationsService,
    private readonly activityService: ActivityService,
    private readonly waitingService: WaitingService,
    private readonly attachmentsService: AttachmentsService,
  ) {}

  list(actor: Actor, input: ListTicketsDto): ListedTicketDto[] {
    const { limit = DEFAULT_TICKET_LIMIT } = input;

    const found = this.find(actor, { ...input, limit });

    return this.withParents(actor, found).map(({ ticket }) => ticket);
  }

  /** One page of the list, with what blocks each ticket and where the next page starts. */
  listPage(actor: Actor, input: ListPageDto): TicketPageDto {
    const { limit = DEFAULT_TICKET_LIMIT, offset = 0 } = input;
    const page = this.find(actor, { ...input, limit, offset });
    // Whether a ticket follows the page tells whether there is a next one.
    const following = { ...input, limit: 1, offset: offset + limit };
    const more = page.length === limit && this.find(actor, following).length > 0;
    const blockers = this.relationsService.findOpenBlockers(
      actor,
      page.map((ticket) => ticket.id),
    );

    return {
      tickets: this.withParents(actor, page).map(({ id, release, ticket }) => ({
        ...ticket,
        release,
        blockedBy: blockers.get(id) ?? [],
      })),
      nextOffset: more ? offset + limit : null,
    };
  }

  private find(actor: Actor, input: ListTicketsDto & { offset?: number }): TicketRecord[] {
    const { project, waiting, ...filters } = input;
    const record = this.projectsService.findRecord(actor, project);
    const projectIds = [record.id];
    const ids = waiting ? this.waitingService.findIds([record]) : undefined;

    return this.ticketsService.search({
      ...filters,
      projectIds,
      ...(ids && { ids }),
      ...(filters.text && {
        textMatchIds: this.commentsService.findTicketIdsWithText(filters.text),
      }),
    });
  }

  private withParents(
    actor: Actor,
    found: TicketRecord[],
  ): { id: number; release: string | null; ticket: ListedTicketDto }[] {
    const parents = this.relationsService.findParents(
      actor,
      found.map((ticket) => ticket.id),
    );

    return found.map((ticket) => ({
      id: ticket.id,
      release: ticket.release,
      ticket: {
        key: ticket.key,
        title: ticket.title,
        status: ticket.status,
        priority: ticket.priority,
        labels: ticket.labels,
        dueDate: ticket.dueDate,
        updatedAt: ticket.updatedAt,
        parent: parents.get(ticket.id) ?? null,
      },
    }));
  }

  get(actor: Actor, key: string, include: GetTicketDto = {}): TicketDetailDto {
    const { id } = this.ticketsService.findRecord(actor, key);
    const detail: TicketDetailDto = {
      ...this.ticketsService.get(actor, key),
      relations: this.relationsService.listForTicket(actor, id),
      attachments: this.attachmentsService.listForTicket(id),
    };
    if (include.comments) {
      detail.comments = this.commentsService.listForTicket(id);
      detail.commentsInTotal = this.commentsService.countInTotal(id);
    }
    if (include.history) detail.history = this.history(actor, id);

    return detail;
  }

  /** Without the links to and from projects the actor has no access to, which name their keys. */
  private history(actor: Actor, ticketId: number): ActivityDto[] {
    const visible = new Set(this.projectsService.list(actor).map((project) => project.key));

    return this.activityService.listForTicket(ticketId).filter((entry) => {
      if (entry.field !== 'relation') return true;

      return visible.has(linkedProjectKey(entry));
    });
  }
}

/** A link's history reads like `blocks BIL-2`, as its old or new value. */
function linkedProjectKey({ oldValue, newValue }: ActivityDto): string {
  const [, ticketKey = ''] = (newValue ?? oldValue ?? '').split(' ');

  return ticketKey.slice(0, ticketKey.lastIndexOf('-'));
}
