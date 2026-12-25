import { Get, Param, Query } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { z } from 'zod';
import type { Actor } from '../common/actor.js';
import { ApiController, CurrentActor } from '../common/apiController.js';
import {
  listedTicketSchema,
  listTicketsSchema,
  ticketDetailSchema,
} from './ticket-views.api.dto.js';
import type { ListedTicketDto, ListTicketsDto, TicketDetailDto } from './ticket-views.dto.js';
import { TicketViewsService } from './ticket-views.service.js';

@ApiController('tickets')
export class TicketViewsController {
  constructor(private readonly ticketViewsService: TicketViewsService) {}

  @Get()
  @ApiOkResponse({ standardSchema: z.array(listedTicketSchema) })
  list(
    @CurrentActor() actor: Actor,
    @Query({ schema: listTicketsSchema }) query: ListTicketsDto,
  ): ListedTicketDto[] {
    return this.ticketViewsService.list(actor, { limit: null, ...query });
  }

  @Get(':key')
  @ApiOkResponse({ standardSchema: ticketDetailSchema })
  get(@CurrentActor() actor: Actor, @Param('key') key: string): TicketDetailDto {
    return this.ticketViewsService.get(actor, key, { comments: true, history: true });
  }
}
