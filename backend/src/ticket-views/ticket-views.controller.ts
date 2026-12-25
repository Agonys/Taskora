import { Get, Param, Query } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { z } from 'zod';
import type { Actor } from '../common/actor.js';
import { ApiController, CurrentActor } from '../common/apiController.js';
import { ticketSummarySchema } from '../tickets/tickets.api.dto.js';
import type { TicketSummaryDto } from '../tickets/tickets.dto.js';
import { listTicketsSchema, ticketDetailSchema } from './ticket-views.api.dto.js';
import type { ListTicketsDto, TicketDetailDto } from './ticket-views.dto.js';
import { TicketViewsService } from './ticket-views.service.js';

@ApiController('tickets')
export class TicketViewsController {
  constructor(private readonly ticketViewsService: TicketViewsService) {}

  @Get()
  @ApiOkResponse({ standardSchema: z.array(ticketSummarySchema) })
  list(
    @CurrentActor() actor: Actor,
    @Query({ schema: listTicketsSchema }) query: ListTicketsDto,
  ): TicketSummaryDto[] {
    return this.ticketViewsService.list(actor, { limit: null, ...query });
  }

  @Get(':key')
  @ApiOkResponse({ standardSchema: ticketDetailSchema })
  get(@CurrentActor() actor: Actor, @Param('key') key: string): TicketDetailDto {
    return this.ticketViewsService.get(actor, key, { comments: true, history: true });
  }
}
