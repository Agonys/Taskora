import { Body, Get, Param, Put } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import type { Actor } from '../common/actor.js';
import { ApiController, CurrentActor } from '../common/apiController.js';
import { projectUploadLimitsSchema, uploadLimitsSchema } from './uploadLimits.api.dto.js';
import type { ProjectUploadLimitsDto, UploadLimitsDto } from './uploadLimits.dto.js';
import { UploadLimitsService } from './uploadLimits.service.js';

/** For the web page only: no `@AcceptsToken()`, so agents can't reach it. */
@ApiController('projects/:key/upload-limits')
export class UploadLimitsController {
  constructor(private readonly uploadLimitsService: UploadLimitsService) {}

  @Get()
  @ApiOkResponse({ standardSchema: projectUploadLimitsSchema })
  get(@CurrentActor() actor: Actor, @Param('key') key: string): ProjectUploadLimitsDto {
    return this.uploadLimitsService.get(actor, key);
  }

  @Put()
  @ApiOkResponse({ standardSchema: projectUploadLimitsSchema })
  set(
    @CurrentActor() actor: Actor,
    @Param('key') key: string,
    @Body({ schema: uploadLimitsSchema }) body: UploadLimitsDto,
  ): ProjectUploadLimitsDto {
    return this.uploadLimitsService.set(actor, key, body);
  }
}
