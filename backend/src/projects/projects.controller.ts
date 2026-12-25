import { Body, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger';
import { z } from 'zod';
import type { Actor } from '../common/actor.js';
import { ApiController, CurrentActor } from '../common/apiController.js';
import { createProjectSchema, projectSchema, updateProjectSchema } from './projects.api.dto.js';
import type { CreateProjectDto, ProjectDto, UpdateProjectDto } from './projects.dto.js';
import { ProjectsService } from './projects.service.js';

@ApiController('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get()
  @ApiOkResponse({ standardSchema: z.array(projectSchema) })
  list(@CurrentActor() actor: Actor): ProjectDto[] {
    return this.projectsService.list(actor);
  }

  @Post()
  @ApiCreatedResponse({ standardSchema: projectSchema })
  create(
    @CurrentActor() actor: Actor,
    @Body({ schema: createProjectSchema }) body: CreateProjectDto,
  ): ProjectDto {
    return this.projectsService.create(actor, body);
  }

  @Patch(':key')
  @ApiOkResponse({ standardSchema: projectSchema })
  update(
    @CurrentActor() actor: Actor,
    @Param('key') key: string,
    @Body({ schema: updateProjectSchema }) body: UpdateProjectDto,
  ): ProjectDto {
    return this.projectsService.update(actor, key, body);
  }
}
