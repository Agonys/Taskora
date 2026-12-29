import type { McpServer } from '@modelcontextprotocol/server';
import type { AttachmentsService } from '../attachments/attachments.service.js';
import { formatBytes } from '../attachments/uploadLimits.dto.js';
import type { Actor } from '../common/actor.js';
import { FILE_TOKEN_MINUTES } from '../tokens/fileTokens.service.js';
import { attachmentSchema, ticketKeySchema } from './ticketSchemas.js';
import { toolResult } from './toolResult.js';

export interface AttachmentToolContext {
  attachmentsService: AttachmentsService;
  /** Where this server was reached, for the HTTP transfers. */
  baseUrl: string;
  allowImport: boolean;
  /** A short-lived token for one ticket's files, with the rights of the asking connection. */
  createFileToken: (ticketKey: string) => string;
}

/** File content never goes through MCP, as it would fill the model's context. */
export function registerAttachmentTools(
  server: McpServer,
  actor: Actor,
  { attachmentsService, baseUrl, allowImport, createFileToken }: AttachmentToolContext,
): void {
  server.registerTool(
    'attachment_commands',
    {
      description: "Gives ready-to-run curl commands to upload and download a ticket's files.",
      inputSchema: ticketKeySchema,
    },
    ({ key }) =>
      toolResult(() => {
        // Refuses an unknown ticket, so that the key is safe to put into a shell command.
        const count = attachmentsService.list(actor, key).length;
        const address = `${baseUrl}/api/tickets/${key.toUpperCase()}/attachments`;
        const authorization = `-H 'Authorization: Bearer ${createFileToken(key)}'`;
        const largest = formatBytes(attachmentsService.maxFileBytes(actor, key));
        const lines = [
          `Upload (max ${largest}): curl -sS --fail-with-body ${authorization} -F 'file=@PATH' '${address}'`,
          // Not --fail-with-body, which would write the error into the file.
          ...(count ? [`Download: curl -sS --fail ${authorization} -o PATH '${address}/ID'`] : []),
          'JPEG, PNG and WebP are compressed. To store the exact file, add the query parameter optimize=false.',
          `The token in them works only for this ticket's files, for ${String(FILE_TOKEN_MINUTES)} minutes; ` +
            'after that, or on error 401, call attachment_commands again for new commands.',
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
