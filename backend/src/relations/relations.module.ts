import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module.js';
import { TicketsModule } from '../tickets/tickets.module.js';
import { RelationsService } from './relations.service.js';

@Module({
  imports: [ActivityModule, TicketsModule],
  providers: [RelationsService],
  exports: [RelationsService],
})
export class RelationsModule {}
