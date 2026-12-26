import type { McpServer } from '@modelcontextprotocol/server';
import type { CommentsService } from '../comments/comments.service.js';
import type { Actor } from '../common/actor.js';
import { deleteCommentSchema, editCommentSchema } from './ticketSchemas.js';
import { toolResult } from './toolResult.js';

export function registerCommentTools(
  server: McpServer,
  actor: Actor,
  commentsService: CommentsService,
): void {
  server.registerTool(
    'edit_comment',
    {
      description:
        'Replaces the text of your own comment, one written with your token. Whether it asks or ' +
        'resolves a question stays as it was.',
      inputSchema: editCommentSchema,
    },
    ({ key, id, body }) =>
      toolResult(() => ({ id: commentsService.edit(actor, key, id, body).id })),
  );

  server.registerTool(
    'delete_comment',
    {
      description:
        'Deletes your own comment, one written with your token; it is then shown nowhere. ' +
        'Deleting a question or the answer that resolved it changes what waits for the user.',
      inputSchema: deleteCommentSchema,
    },
    ({ key, id }) =>
      toolResult(() => {
        commentsService.delete(actor, key, id);

        return 'Deleted.';
      }),
  );
}
