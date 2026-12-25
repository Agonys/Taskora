import {
  Body,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Put,
  StreamableFile,
  UploadedFile,
  UseFilters,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiProduces,
} from '@nestjs/swagger';
import { z } from 'zod';
import type { Actor } from '../common/actor.js';
import { ApiController, CurrentActor } from '../common/apiController.js';
import { DomainError } from '../common/errors.js';
import {
  fileUpload,
  tooLargeFilter,
  UNTRUSTED_HEADERS,
  type UploadedFileDto,
} from '../common/upload.js';
import { createProjectSchema, projectSchema, updateProjectSchema } from './projects.api.dto.js';
import {
  type CreateProjectDto,
  ICON_TOO_LARGE_MESSAGE,
  MAX_ICON_BYTES,
  type ProjectDto,
  type UpdateProjectDto,
} from './projects.dto.js';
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

  @Put(':key/icon')
  @UseInterceptors(fileUpload(MAX_ICON_BYTES))
  @UseFilters(tooLargeFilter(ICON_TOO_LARGE_MESSAGE))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOkResponse({ standardSchema: projectSchema })
  uploadIcon(
    @CurrentActor() actor: Actor,
    @Param('key') key: string,
    @UploadedFile() file: UploadedFileDto | undefined,
  ): Promise<ProjectDto> {
    if (!file) throw new DomainError('invalid', 'Send the file as the multipart field "file".');

    return this.projectsService.uploadIcon(actor, key, file.buffer);
  }

  @Get(':key/icon')
  @Header('X-Content-Type-Options', UNTRUSTED_HEADERS['X-Content-Type-Options'])
  @Header('Content-Security-Policy', UNTRUSTED_HEADERS['Content-Security-Policy'])
  // The address changes with every upload.
  @Header('Cache-Control', 'private, max-age=31536000, immutable')
  @ApiProduces('image/png')
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  icon(@CurrentActor() actor: Actor, @Param('key') key: string): StreamableFile {
    return new StreamableFile(this.projectsService.iconImage(actor, key), { type: 'image/png' });
  }
}
