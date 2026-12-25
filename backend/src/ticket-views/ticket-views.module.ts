import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module.js';
import { AttachmentsModule } from '../attachments/attachments.module.js';
import { CommentsModule } from '../comments/comments.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { RelationsModule } from '../relations/relations.module.js';
import { TicketsModule } from '../tickets/tickets.module.js';
import { WaitingModule } from '../waiting/waiting.module.js';
import { TicketViewsService } from './ticket-views.service.js';
import { TicketViewsController } from './ticket-views.controller.js';

@Module({
  imports: [
    ActivityModule,
    AttachmentsModule,
    CommentsModule,
    ProjectsModule,
    RelationsModule,
    TicketsModule,
    WaitingModule,
  ],
  controllers: [TicketViewsController],
  providers: [TicketViewsService],
  exports: [TicketViewsService],
})
export class TicketViewsModule {}
