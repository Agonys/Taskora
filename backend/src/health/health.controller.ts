import { Controller, Get } from '@nestjs/common';
import type { HealthDto } from './health.dto.js';
import { HealthService } from './health.service.js';

@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  check(): HealthDto {
    return this.healthService.check();
  }
}
