import { Module } from '@nestjs/common';
import { CommentsModule } from '../comments/comments.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { TicketsModule } from '../tickets/tickets.module.js';
import { WaitingService } from './waiting.service.js';
import { WaitingController } from './waiting.controller.js';

@Module({
  imports: [CommentsModule, ProjectsModule, TicketsModule],
  controllers: [WaitingController],
  providers: [WaitingService],
  exports: [WaitingService],
})
export class WaitingModule {}
