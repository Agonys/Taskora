import { Module } from '@nestjs/common';
import { AttachmentsModule } from '../attachments/attachments.module.js';
import { CommentsModule } from '../comments/comments.module.js';
import { LabelManagementModule } from '../label-management/labelManagement.module.js';
import { OAuthModule } from '../oauth/oauth.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { RelationsModule } from '../relations/relations.module.js';
import { TicketViewsModule } from '../ticket-views/ticket-views.module.js';
import { TicketsModule } from '../tickets/tickets.module.js';
import { TokensModule } from '../tokens/tokens.module.js';
import { McpController } from './mcp.controller.js';
import { McpService } from './mcp.service.js';

// The imports stay in the decorator: their order is the order of the paths in the OpenAPI document.
@Module({
  imports: [
    AttachmentsModule,
    CommentsModule,
    LabelManagementModule,
    OAuthModule,
    ProjectsModule,
    RelationsModule,
    TicketViewsModule,
    TicketsModule,
    TokensModule,
  ],
  controllers: [McpController],
  providers: [McpService],
})
export class McpModule {}
