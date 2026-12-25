import { type DynamicModule, Module } from '@nestjs/common';
import type { Config } from './common/config.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthModule } from './health/health.module.js';
import { McpModule } from './mcp/mcp.module.js';
import { TicketViewsModule } from './ticket-views/ticket-views.module.js';
import { TokensModule } from './tokens/tokens.module.js';
import { UsersModule } from './users/users.module.js';

@Module({})
export class AppModule {
  static register(config: Config): DynamicModule {
    return {
      module: AppModule,
      // The other features come with these.
      imports: [
        DatabaseModule.register(config.databasePath),
        HealthModule,
        UsersModule.register(config.defaultUser),
        TokensModule,
        TicketViewsModule,
        McpModule,
      ],
    };
  }
}
