import { type DynamicModule, Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module.js';
import type { Config } from './common/config.js';
import { ImportSwitchModule } from './common/importSwitch.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthModule } from './health/health.module.js';
import { HttpModule } from './http/http.module.js';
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
        // First, so that its checks run before anything else.
        HttpModule.register(config.webRoot),
        DatabaseModule.register(config.databasePath),
        ImportSwitchModule.register(config.allowImport),
        HealthModule,
        UsersModule.register(config.defaultUserName),
        TokensModule,
        AuthModule.register(config.defaultUserName),
        TicketViewsModule,
        McpModule,
      ],
    };
  }
}
