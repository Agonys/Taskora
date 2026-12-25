import { Get } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { z } from 'zod';
import type { Actor } from '../common/actor.js';
import { ApiController, CurrentActor } from '../common/apiController.js';
import { waitingTicketSchema } from './waiting.api.dto.js';
import type { WaitingTicketDto } from './waiting.dto.js';
import { WaitingService } from './waiting.service.js';

@ApiController('waiting')
export class WaitingController {
  constructor(private readonly waitingService: WaitingService) {}

  @Get()
  @ApiOkResponse({ standardSchema: z.array(waitingTicketSchema) })
  list(@CurrentActor() actor: Actor): WaitingTicketDto[] {
    return this.waitingService.list(actor);
  }
}
