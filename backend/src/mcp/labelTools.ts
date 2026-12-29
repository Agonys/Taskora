import type { McpServer } from '@modelcontextprotocol/server';
import type { Actor } from '../common/actor.js';
import type { LabelManagementService } from '../label-management/labelManagement.service.js';
import { listLabelsSchema } from './ticketSchemas.js';
import { toolResult } from './toolResult.js';

export function registerLabelTools(
  server: McpServer,
  actor: Actor,
  labelManagementService: LabelManagementService,
): void {
  server.registerTool(
    'list_labels',
    {
      description:
        "Lists a project's labels and how many tickets use each. Call it before giving a ticket " +
        'a label, and use one that matches instead of a similar new name. Only the user renames, ' +
        'merges and deletes labels.',
      inputSchema: listLabelsSchema,
    },
    ({ project }) =>
      toolResult(() =>
        labelManagementService.list(actor, project).map(({ name, tickets }) => ({ name, tickets })),
      ),
  );
}
