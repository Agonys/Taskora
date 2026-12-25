import { Body, Delete, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger';
import type { Actor } from '../common/actor.js';
import { ApiController, CurrentActor } from '../common/apiController.js';
import { createTicketSchema, ticketSchema, updateTicketSchema } from './tickets.api.dto.js';
import type { CreateTicketDto, TicketDto, UpdateTicketDto } from './tickets.dto.js';
import { TicketsService } from './tickets.service.js';

/** Changes to tickets; reading them is in `ticket-views`. */
@ApiController('tickets')
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  @Post()
  @ApiCreatedResponse({ standardSchema: ticketSchema })
  create(
    @CurrentActor() actor: Actor,
    @Body({ schema: createTicketSchema }) body: CreateTicketDto,
  ): TicketDto {
    return this.ticketsService.create(actor, body);
  }

  @Patch(':key')
  @ApiOkResponse({ standardSchema: ticketSchema })
  update(
    @CurrentActor() actor: Actor,
    @Param('key') key: string,
    @Body({ schema: updateTicketSchema }) body: UpdateTicketDto,
  ): TicketDto {
    return this.ticketsService.update(actor, key, body);
  }

  /** Moves the ticket to the trash. */
  @Delete(':key')
  @ApiOkResponse({ standardSchema: ticketSchema })
  trash(@CurrentActor() actor: Actor, @Param('key') key: string): TicketDto {
    return this.ticketsService.trash(actor, key);
  }

  @Post(':key/restore')
  @HttpCode(200)
  @ApiOkResponse({ standardSchema: ticketSchema })
  restore(@CurrentActor() actor: Actor, @Param('key') key: string): TicketDto {
    return this.ticketsService.restore(actor, key);
  }
}
