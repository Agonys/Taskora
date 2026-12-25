import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { healthSchema } from './health.api.dto.js';
import type { HealthDto } from './health.dto.js';
import { HealthService } from './health.service.js';

// Also under `/api`, where the web page's proxy reaches it.
@Controller(['health', 'api/health'])
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOkResponse({ standardSchema: healthSchema })
  check(): HealthDto {
    return this.healthService.check();
  }
}
