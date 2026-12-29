import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { TicketsModule } from '../tickets/tickets.module.js';
import { AttachmentsController } from './attachments.controller.js';
import { AttachmentsService } from './attachments.service.js';
import { ImageOptimizerService } from './imageOptimizer.service.js';
import { UploadLimitsController } from './uploadLimits.controller.js';
import { UploadLimitsService } from './uploadLimits.service.js';

@Module({
  imports: [ActivityModule, ProjectsModule, TicketsModule],
  controllers: [AttachmentsController, UploadLimitsController],
  providers: [AttachmentsService, ImageOptimizerService, UploadLimitsService],
  exports: [AttachmentsService],
})
export class AttachmentsModule {}
