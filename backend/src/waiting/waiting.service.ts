import { Injectable } from '@nestjs/common';
import { CommentsService } from '../comments/comments.service.js';
import { type Actor, requireManager } from '../common/actor.js';
import { ProjectsService } from '../projects/projects.service.js';
import { TicketsService } from '../tickets/tickets.service.js';
import type { WaitingTicketDto } from './waiting.dto.js';

/** What needs the user: tickets in To Review and tickets with an open question. */
@Injectable()
export class WaitingService {
  constructor(
    private readonly projectsService: ProjectsService,
    private readonly ticketsService: TicketsService,
    private readonly commentsService: CommentsService,
  ) {}

  list(actor: Actor): WaitingTicketDto[] {
    requireManager(actor);

    const projectIds = this.projectsService.listRecords(actor).map((project) => project.id);
    const questions = this.commentsService.findOpenQuestions();
    const ids = this.findIds(projectIds, questions);

    return this.ticketsService.search({ projectIds, ids }).map((ticket) => ({
      key: ticket.key,
      title: ticket.title,
      status: ticket.status,
      priority: ticket.priority,
      labels: ticket.labels,
      dueDate: ticket.dueDate,
      updatedAt: ticket.updatedAt,
      question: questions.get(ticket.id) ?? null,
    }));
  }

  /** The ids of the waiting tickets in these projects, possibly with trashed ones. */
  findIds(projectIds: number[], questions = this.commentsService.findOpenQuestions()): number[] {
    const inReview = this.ticketsService.search({ projectIds, status: 'To Review' });

    return [...new Set([...inReview.map((ticket) => ticket.id), ...questions.keys()])];
  }
}
