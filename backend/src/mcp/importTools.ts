import type { McpServer } from '@modelcontextprotocol/server';
import type { CommentsService } from '../comments/comments.service.js';
import type { Actor } from '../common/actor.js';
import type { TicketsService } from '../tickets/tickets.service.js';
import { importCommentSchema, importTicketSchema } from './ticketSchemas.js';
import { toolResult } from './toolResult.js';

export interface ImportToolServices {
  ticketsService: TicketsService;
  commentsService: CommentsService;
}

/** Only registered with `ALLOW_IMPORT=true`, for the orchestrator. */
export function registerImportTools(
  server: McpServer,
  actor: Actor,
  { ticketsService, commentsService }: ImportToolServices,
): void {
  server.registerTool(
    'import_ticket',
    {
      description: 'Creates a ticket from another tracker, with its old number and dates.',
      inputSchema: importTicketSchema,
    },
    (input) => toolResult(() => ({ key: ticketsService.importTicket(actor, input).key })),
  );

  server.registerTool(
    'import_comment',
    {
      description:
        "Adds an old comment with its date. Send each ticket's comments oldest first: " +
        'they are shown in the order they are added.',
      inputSchema: importCommentSchema,
    },
    ({ key, ...comment }) =>
      toolResult(() => ({ id: commentsService.importComment(actor, key, comment).id })),
  );
}
