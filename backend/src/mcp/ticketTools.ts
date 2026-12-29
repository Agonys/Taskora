import type { McpServer } from '@modelcontextprotocol/server';
import type { CommentsService } from '../comments/comments.service.js';
import type { Actor } from '../common/actor.js';
import type { RelationsService } from '../relations/relations.service.js';
import type { PagedTicketDto } from '../ticket-views/ticket-views.dto.js';
import type { TicketViewsService } from '../ticket-views/ticket-views.service.js';
import type { TicketsService } from '../tickets/tickets.service.js';
import { shortenHistory } from './shortenHistory.js';
import {
  addCommentSchema,
  createTicketSchema,
  getTicketSchema,
  linkTicketsSchema,
  listTicketsSchema,
  ticketKeySchema,
  updateTicketSchema,
} from './ticketSchemas.js';
import { toolResult } from './toolResult.js';

export interface TicketToolServices {
  ticketViewsService: TicketViewsService;
  ticketsService: TicketsService;
  commentsService: CommentsService;
  relationsService: RelationsService;
}

export function registerTicketTools(
  server: McpServer,
  actor: Actor,
  services: TicketToolServices,
): void {
  const { ticketViewsService, ticketsService, commentsService, relationsService } = services;

  server.registerTool(
    'list_tickets',
    {
      description:
        "Lists a project's tickets; empty fields are left out and blockedBy names unfinished " +
        'blockers. A nextOffset means more match: call again with the same input and it as offset.',
      inputSchema: listTicketsSchema,
    },
    (input) =>
      toolResult(() => {
        const { tickets, nextOffset } = ticketViewsService.listPage(actor, input);

        return { tickets: tickets.map(compactTicket), ...(nextOffset !== null && { nextOffset }) };
      }),
  );

  server.registerTool(
    'get_ticket',
    {
      description:
        'Reads a ticket with its relations and attached files, and on request comments and history.',
      inputSchema: getTicketSchema,
    },
    ({ key, ...include }) =>
      toolResult(() => {
        const { attachments, history, commentsInTotal, ...ticket } = ticketViewsService.get(
          actor,
          key,
          include,
        );
        const files = attachments.map(({ id, fileName, size }) => ({ id, fileName, size }));

        return {
          ...ticket,
          // Only said when some were deleted.
          ...(commentsInTotal !== ticket.comments?.length && { commentsInTotal }),
          ...(files.length && { attachments: files }),
          ...(history && { history: shortenHistory(history) }),
        };
      }),
  );

  server.registerTool(
    'create_ticket',
    {
      description: 'Creates a ticket, in Backlog unless a status is given.',
      inputSchema: createTicketSchema,
    },
    (input) => toolResult(() => ({ key: ticketsService.create(actor, input).key })),
  );

  server.registerTool(
    'update_ticket',
    {
      description:
        'Changes the given fields of a ticket. To add to the labels or the description without ' +
        'replacing them, use addLabels, removeLabels or appendDescription.',
      inputSchema: updateTicketSchema,
    },
    ({ key, ...changes }) =>
      toolResult(() => {
        const ticket = ticketsService.update(actor, key, changes);

        return { key: ticket.key, status: ticket.status, version: ticket.version };
      }),
  );

  server.registerTool(
    'trash_ticket',
    {
      description: 'Moves a ticket to the trash, from where it can be restored.',
      inputSchema: ticketKeySchema,
    },
    ({ key }) => toolResult(() => `${ticketsService.trash(actor, key).key} is in the trash.`),
  );

  server.registerTool(
    'restore_ticket',
    { description: 'Restores a ticket from the trash.', inputSchema: ticketKeySchema },
    ({ key }) => toolResult(() => `${ticketsService.restore(actor, key).key} is restored.`),
  );

  server.registerTool(
    'add_comment',
    { description: 'Comments on a ticket.', inputSchema: addCommentSchema },
    ({ key, ...comment }) =>
      toolResult(() => ({ id: commentsService.add(actor, key, comment).id })),
  );

  server.registerTool(
    'link_tickets',
    {
      description: 'Adds or removes a relation between two tickets.',
      inputSchema: linkTicketsSchema,
    },
    (input) =>
      toolResult(() => {
        relationsService.link(actor, input);

        return input.remove ? 'Unlinked.' : 'Linked.';
      }),
  );
}

/** Leaves out what is empty, because agents pay for every token of a list. */
function compactTicket(ticket: PagedTicketDto) {
  const { key, title, status, priority, labels, release, parent, blockedBy, updatedAt } = ticket;

  return {
    key,
    title,
    status,
    ...(priority !== 'none' && { priority }),
    ...(labels.length && { labels }),
    ...(release && { release }),
    ...(parent && { parent: parent.key }),
    ...(blockedBy.length && { blockedBy }),
    updatedAt,
  };
}
