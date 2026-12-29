import { Module } from '@nestjs/common';
import { LabelsModule } from '../labels/labels.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { TicketsModule } from '../tickets/tickets.module.js';
import { LabelManagementService } from './labelManagement.service.js';
import { LabelsController } from './labels.controller.js';

@Module({
  imports: [LabelsModule, ProjectsModule, TicketsModule],
  controllers: [LabelsController],
  providers: [LabelManagementService],
  exports: [LabelManagementService],
})
export class LabelManagementModule {}
