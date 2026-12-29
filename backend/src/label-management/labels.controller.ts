import {
  Body,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse } from '@nestjs/swagger';
import { z } from 'zod';
import type { Actor } from '../common/actor.js';
import { ApiController, CurrentActor } from '../common/apiController.js';
import type { CreateLabelDto, LabelDto, UpdateLabelDto } from '../labels/labels.dto.js';
import {
  createLabelSchema,
  labelSchema,
  mergeLabelSchema,
  updateLabelSchema,
} from './labels.api.dto.js';
import { LabelManagementService } from './labelManagement.service.js';

/** For the web page only: agents list labels and use them through MCP. */
@ApiController('labels')
export class LabelsController {
  constructor(private readonly labelManagementService: LabelManagementService) {}

  /** Of one project, or of all when left out. */
  @Get()
  @ApiOkResponse({ standardSchema: z.array(labelSchema) })
  list(
    @CurrentActor() actor: Actor,
    @Query({ schema: z.strictObject({ project: z.string().optional() }) })
    query: { project?: string },
  ): LabelDto[] {
    return this.labelManagementService.list(actor, query.project);
  }

  @Post()
  @ApiCreatedResponse({ standardSchema: labelSchema })
  create(
    @CurrentActor() actor: Actor,
    @Body({ schema: createLabelSchema }) body: CreateLabelDto,
  ): LabelDto {
    return this.labelManagementService.create(actor, body);
  }

  @Patch(':id')
  @ApiOkResponse({ standardSchema: labelSchema })
  update(
    @CurrentActor() actor: Actor,
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: updateLabelSchema }) body: UpdateLabelDto,
  ): LabelDto {
    return this.labelManagementService.update(actor, id, body);
  }

  /** Takes the label off every ticket. */
  @Delete(':id')
  @HttpCode(204)
  @ApiNoContentResponse()
  delete(@CurrentActor() actor: Actor, @Param('id', ParseIntPipe) id: number): void {
    this.labelManagementService.delete(actor, id);
  }

  /** Gives this label's tickets the other label and deletes this one. */
  @Post(':id/merge')
  @HttpCode(200)
  @ApiOkResponse({ standardSchema: labelSchema })
  merge(
    @CurrentActor() actor: Actor,
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: mergeLabelSchema }) body: { into: number },
  ): LabelDto {
    return this.labelManagementService.merge(actor, id, body.into);
  }
}
