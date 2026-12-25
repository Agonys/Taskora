import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import type { Actor } from '../common/actor.js';
import type { ProjectsService } from '../projects/projects.service.js';
import { toolResult } from './toolResult.js';

export function registerProjectTools(
  server: McpServer,
  actor: Actor,
  projectsService: ProjectsService,
): void {
  server.registerTool('list_projects', { description: 'Lists the projects with their keys.' }, () =>
    toolResult(() =>
      projectsService
        .list(actor)
        // `archived` is only there when it says something.
        .map(({ key, name, archived }) => ({ key, name, ...(archived && { archived }) })),
    ),
  );

  server.registerTool(
    'create_project',
    {
      description: 'Creates a project. Its key prefix never changes.',
      inputSchema: z.strictObject({
        name: z.string(),
        keyPrefix: z.string().describe('1 to 10 letters or digits, such as BIL'),
      }),
    },
    (input) => toolResult(() => ({ key: projectsService.create(actor, input).key })),
  );

  server.registerTool(
    'update_project',
    {
      description: 'Renames or archives a project.',
      inputSchema: z.strictObject({
        key: z.string(),
        name: z.string().optional(),
        archived: z.boolean().optional(),
      }),
    },
    ({ key, ...changes }) =>
      toolResult(() => ({ key: projectsService.update(actor, key, changes).key })),
  );
}
