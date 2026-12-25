import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { TicketsService } from './tickets.service.js';

@Module({
  imports: [ActivityModule, ProjectsModule],
  providers: [TicketsService],
  exports: [TicketsService],
})
export class TicketsModule {}
