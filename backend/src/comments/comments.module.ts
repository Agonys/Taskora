import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module.js';
import { TicketsModule } from '../tickets/tickets.module.js';
import { CommentsService } from './comments.service.js';
import { CommentsController } from './comments.controller.js';

@Module({
  imports: [ActivityModule, TicketsModule],
  controllers: [CommentsController],
  providers: [CommentsService],
  exports: [CommentsService],
})
export class CommentsModule {}
