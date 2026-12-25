import { Module } from '@nestjs/common';
import { TicketsModule } from '../tickets/tickets.module.js';
import { CommentsService } from './comments.service.js';

@Module({
  imports: [TicketsModule],
  providers: [CommentsService],
  exports: [CommentsService],
})
export class CommentsModule {}
