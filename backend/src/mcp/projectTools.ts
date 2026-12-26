import type { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod';
import type { Actor } from '../common/actor.js';
import { PROJECT_COLORS } from '../projects/projects.dto.js';
import type { ProjectsService } from '../projects/projects.service.js';
import { toolResult } from './toolResult.js';

// The service checks the value, so that a refusal says what to do instead.
const COLOR =
  `${PROJECT_COLORS.join(', ')}, or a hex color such as #38bdf8 that can be seen on a dark ` +
  'page (contrast 3:1)';

export function registerProjectTools(
  server: McpServer,
  actor: Actor,
  projectsService: ProjectsService,
): void {
  server.registerTool(
    'list_projects',
    { description: 'Lists the projects with their keys and any color set.' },
    () =>
      toolResult(() =>
        projectsService
          .list(actor)
          // `archived` and `color` are only there when they say something.
          .map(({ key, name, archived, color }) => ({
            key,
            name,
            ...(archived && { archived }),
            ...(color && { color }),
          })),
      ),
  );

  server.registerTool(
    'create_project',
    {
      description: 'Creates a project. Its key prefix never changes.',
      inputSchema: z.strictObject({
        name: z.string(),
        keyPrefix: z.string().describe('1 to 10 letters or digits, such as BIL'),
        color: z.string().optional().describe(COLOR),
      }),
    },
    (input) => toolResult(() => ({ key: projectsService.create(actor, input).key })),
  );

  server.registerTool(
    'update_project',
    {
      description: 'Renames, colors or archives a project.',
      inputSchema: z.strictObject({
        key: z.string(),
        name: z.string().optional(),
        archived: z.boolean().optional(),
        color: z.string().nullable().optional().describe(`${COLOR}; null goes back to the default`),
      }),
    },
    ({ key, ...changes }) =>
      toolResult(() => ({ key: projectsService.update(actor, key, changes).key })),
  );
}
