import { type DynamicModule, Module } from '@nestjs/common';
import { CommentsModule } from '../comments/comments.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { RelationsModule } from '../relations/relations.module.js';
import { TicketViewsModule } from '../ticket-views/ticket-views.module.js';
import { TicketsModule } from '../tickets/tickets.module.js';
import { TokensModule } from '../tokens/tokens.module.js';
import { McpController } from './mcp.controller.js';
import { ALLOW_IMPORT, McpService } from './mcp.service.js';

// The imports stay in the decorator: their order is the order of the paths in the OpenAPI document.
@Module({
  imports: [
    CommentsModule,
    ProjectsModule,
    RelationsModule,
    TicketViewsModule,
    TicketsModule,
    TokensModule,
  ],
  controllers: [McpController],
  providers: [McpService],
})
export class McpModule {
  static register(allowImport: boolean): DynamicModule {
    return { module: McpModule, providers: [{ provide: ALLOW_IMPORT, useValue: allowImport }] };
  }
}
