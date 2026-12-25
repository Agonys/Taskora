import { type DynamicModule, Module } from '@nestjs/common';
import type { Config } from './common/config.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthModule } from './health/health.module.js';

@Module({})
export class AppModule {
  static register(config: Config): DynamicModule {
    return {
      module: AppModule,
      imports: [DatabaseModule.register(config.databasePath), HealthModule],
    };
  }
}
