import { Injectable } from '@nestjs/common';
import { ActivityService } from '../activity/activity.service.js';
import { AttachmentsService } from '../attachments/attachments.service.js';
import { CommentsService } from '../comments/comments.service.js';
import type { Actor } from '../common/actor.js';
import { ProjectsService } from '../projects/projects.service.js';
import { RelationsService } from '../relations/relations.service.js';
import { DEFAULT_TICKET_LIMIT } from '../tickets/tickets.dto.js';
import { TicketsService } from '../tickets/tickets.service.js';
import { WaitingService } from '../waiting/waiting.service.js';
import type {
  GetTicketDto,
  ListedTicketDto,
  ListTicketsDto,
  TicketDetailDto,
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
    const { project, waiting, limit = DEFAULT_TICKET_LIMIT, ...filters } = input;
    const projectIds = [this.projectsService.findRecord(actor, project).id];
    const ids = waiting ? this.waitingService.findIds(projectIds) : undefined;

    const found = this.ticketsService.search({
      ...filters,
      projectIds,
      limit,
      ...(ids && { ids }),
    });
    const parents = this.relationsService.findParents(found.map((ticket) => ticket.id));

    return found.map((ticket) => ({
      key: ticket.key,
      title: ticket.title,
      status: ticket.status,
      priority: ticket.priority,
      labels: ticket.labels,
      dueDate: ticket.dueDate,
      updatedAt: ticket.updatedAt,
      parent: parents.get(ticket.id) ?? null,
    }));
  }

  get(actor: Actor, key: string, include: GetTicketDto = {}): TicketDetailDto {
    const { id } = this.ticketsService.findRecord(actor, key);
    const detail: TicketDetailDto = {
      ...this.ticketsService.get(actor, key),
      relations: this.relationsService.listForTicket(id),
      attachments: this.attachmentsService.listForTicket(id),
    };
    if (include.comments) detail.comments = this.commentsService.listForTicket(id);
    if (include.history) detail.history = this.activityService.listForTicket(id);

    return detail;
  }
}
