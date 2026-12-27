import { Body, Delete, Get, HttpCode, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse } from '@nestjs/swagger';
import { z } from 'zod';
import type { Actor } from '../common/actor.js';
import { ApiController, CurrentActor } from '../common/apiController.js';
import {
  createdTokenSchema,
  createTokenSchema,
  projectAccessSchema,
  tokenSchema,
} from './tokens.api.dto.js';
import type { CreatedTokenDto, CreateTokenDto, ProjectAccessDto, TokenDto } from './tokens.dto.js';
import { TokensService } from './tokens.service.js';

@ApiController('tokens')
export class TokensController {
  constructor(private readonly tokensService: TokensService) {}

  @Get()
  @ApiOkResponse({ standardSchema: z.array(tokenSchema) })
  list(@CurrentActor() actor: Actor): TokenDto[] {
    return this.tokensService.list(actor);
  }

  /** The only answer that holds the token's secret. */
  @Post()
  @ApiCreatedResponse({ standardSchema: createdTokenSchema })
  create(
    @CurrentActor() actor: Actor,
    @Body({ schema: createTokenSchema }) body: CreateTokenDto,
  ): CreatedTokenDto {
    return this.tokensService.create(actor, body);
  }

  /** Applies from the token's next request on. */
  @Put(':id/project-access')
  @ApiOkResponse({ standardSchema: tokenSchema })
  setProjectAccess(
    @CurrentActor() actor: Actor,
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: projectAccessSchema }) body: ProjectAccessDto,
  ): TokenDto {
    return this.tokensService.setProjectAccess(actor, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiNoContentResponse()
  revoke(@CurrentActor() actor: Actor, @Param('id', ParseIntPipe) id: number): void {
    this.tokensService.revoke(actor, id);
  }
}
