import { Body, Delete, Get, HttpCode, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse } from '@nestjs/swagger';
import { z } from 'zod';
import type { Actor } from '../common/actor.js';
import { ApiController, CurrentActor } from '../common/apiController.js';
import { createdTokenSchema, createTokenSchema, tokenSchema } from './tokens.api.dto.js';
import type { CreatedTokenDto, CreateTokenDto, TokenDto } from './tokens.dto.js';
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

  @Delete(':id')
  @HttpCode(204)
  @ApiNoContentResponse()
  revoke(@CurrentActor() actor: Actor, @Param('id', ParseIntPipe) id: number): void {
    this.tokensService.revoke(actor, id);
  }
}
