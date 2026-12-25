import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module.js';
import { CommentsModule } from '../comments/comments.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { RelationsModule } from '../relations/relations.module.js';
import { TicketsModule } from '../tickets/tickets.module.js';
import { WaitingModule } from '../waiting/waiting.module.js';
import { TicketViewsService } from './ticket-views.service.js';

@Module({
  imports: [
    ActivityModule,
    CommentsModule,
    ProjectsModule,
    RelationsModule,
    TicketsModule,
    WaitingModule,
  ],
  providers: [TicketViewsService],
  exports: [TicketViewsService],
})
export class TicketViewsModule {}
