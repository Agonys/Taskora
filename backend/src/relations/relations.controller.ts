import { Body, Delete, HttpCode, Post, Query } from '@nestjs/common';
import { ApiNoContentResponse } from '@nestjs/swagger';
import type { Actor } from '../common/actor.js';
import { ApiController, CurrentActor } from '../common/apiController.js';
import { linkSchema, unlinkSchema } from './relations.api.dto.js';
import type { LinkTicketsDto } from './relations.dto.js';
import { RelationsService } from './relations.service.js';

@ApiController('relations')
export class RelationsController {
  constructor(private readonly relationsService: RelationsService) {}

  @Post()
  @HttpCode(204)
  @ApiNoContentResponse()
  link(@CurrentActor() actor: Actor, @Body({ schema: linkSchema }) body: LinkTicketsDto): void {
    this.relationsService.link(actor, body);
  }

  @Delete()
  @HttpCode(204)
  @ApiNoContentResponse()
  unlink(
    @CurrentActor() actor: Actor,
    @Query({ schema: unlinkSchema }) query: LinkTicketsDto,
  ): void {
    this.relationsService.link(actor, { ...query, remove: true });
  }
}
