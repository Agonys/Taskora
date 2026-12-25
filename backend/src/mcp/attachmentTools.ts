import type { McpServer } from '@modelcontextprotocol/server';
import type { AttachmentsService } from '../attachments/attachments.service.js';
import type { Actor } from '../common/actor.js';
import { attachmentSchema, ticketKeySchema } from './ticketSchemas.js';
import { toolResult } from './toolResult.js';

export interface AttachmentToolContext {
  attachmentsService: AttachmentsService;
  /** Where this server was reached, for the HTTP transfers. */
  baseUrl: string;
  allowImport: boolean;
}

/** File content never goes through MCP, as it would fill the model's context. */
export function registerAttachmentTools(
  server: McpServer,
  actor: Actor,
  { attachmentsService, baseUrl, allowImport }: AttachmentToolContext,
): void {
  server.registerTool(
    'attachment_commands',
    {
      description: "Gives the curl commands to upload and download a ticket's files.",
      inputSchema: ticketKeySchema,
    },
    ({ key }) =>
      toolResult(() => {
        // Refuses an unknown ticket, so that the key is safe to put into a shell command.
        const count = attachmentsService.list(actor, key).length;
        const address = `${baseUrl}/api/tickets/${key.toUpperCase()}/attachments`;
        const curl = 'curl -sS --fail-with-body -H "Authorization: Bearer $TASKORA_TOKEN"';
        const lines = [
          `Upload (max 10 MB): ${curl} -F 'file=@PATH' '${address}'`,
          ...(count ? [`Download: ${curl} -o PATH '${address}/ID'`] : []),
          'JPEG, PNG and WebP are compressed. To store the exact file, add the query parameter optimize=false.',
          'TASKORA_TOKEN is your Taskora token; if it is not set, ask the user for it to be.',
        ];
        if (allowImport && actor.role === 'orchestrator') {
          lines.push(
            'For an old file, add the query parameter createdAt=2025-03-01T14:30:00Z' +
              ' and optionally author=NAME (URL-encoded).',
          );
        }

        return lines.join('\n');
      }),
  );

  server.registerTool(
    'delete_attachment',
    { description: 'Deletes an attached file for good.', inputSchema: attachmentSchema },
    ({ key, id }) =>
      toolResult(() => {
        attachmentsService.remove(actor, key, id);

        return 'Deleted.';
      }),
  );
}
