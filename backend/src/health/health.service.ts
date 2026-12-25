import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DATABASE, type Database } from '../database/database.module.js';
import type { HealthDto } from './health.dto.js';

@Injectable()
export class HealthService {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  /** Throws, and so answers 500, when the database can't be queried. */
  check(): HealthDto {
    this.database.get(sql`select 1`);

    return { status: 'ok' };
  }
}
