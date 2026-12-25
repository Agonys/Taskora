import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module.js';
import { TicketsModule } from '../tickets/tickets.module.js';
import { AttachmentsController } from './attachments.controller.js';
import { AttachmentsService } from './attachments.service.js';
import { ImageOptimizerService } from './imageOptimizer.service.js';

@Module({
  imports: [ActivityModule, TicketsModule],
  controllers: [AttachmentsController],
  providers: [AttachmentsService, ImageOptimizerService],
  exports: [AttachmentsService],
})
export class AttachmentsModule {}
