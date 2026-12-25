import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module.js';
import { TicketsModule } from '../tickets/tickets.module.js';
import { RelationsService } from './relations.service.js';
import { RelationsController } from './relations.controller.js';

@Module({
  imports: [ActivityModule, TicketsModule],
  controllers: [RelationsController],
  providers: [RelationsService],
  exports: [RelationsService],
})
export class RelationsModule {}
