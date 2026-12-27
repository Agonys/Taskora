import { Body, Get, Post, Query, Req } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger';
import type { Actor } from '../common/actor.js';
import { ApiController, type ApiRequest, CurrentActor } from '../common/apiController.js';
import { readBaseUrl } from '../common/baseUrl.js';
import { AuthorizationService } from './authorization.service.js';
import {
  approveConnectionSchema,
  approvedConnectionSchema,
  connectionRequestSchema,
  requestQuerySchema,
} from './oauth.api.dto.js';
import type {
  ApproveConnectionDto,
  ApprovedConnectionDto,
  ConnectionRequestDto,
} from './oauth.dto.js';

/**
 * What the page behind `/connect` asks. It takes the web page's session only: an agent must never
 * be able to approve itself, so this controller must not get `@AcceptsToken()`.
 */
@ApiController('connections')
export class ConnectionsController {
  constructor(private readonly authorizationService: AuthorizationService) {}

  /** `request` is the query string the client opened the page with. */
  @Get('request')
  @ApiOkResponse({ standardSchema: connectionRequestSchema })
  describe(
    @CurrentActor() actor: Actor,
    @Query({ schema: requestQuerySchema }) { request }: { request: string },
    @Req() httpRequest: ApiRequest,
  ): Promise<ConnectionRequestDto> {
    return this.authorizationService.describe(actor, request, readBaseUrl(httpRequest));
  }

  @Post()
  @ApiCreatedResponse({ standardSchema: approvedConnectionSchema })
  approve(
    @CurrentActor() actor: Actor,
    @Body({ schema: approveConnectionSchema }) body: ApproveConnectionDto,
    @Req() httpRequest: ApiRequest,
  ): Promise<ApprovedConnectionDto> {
    return this.authorizationService.approve(actor, body, readBaseUrl(httpRequest));
  }
}
