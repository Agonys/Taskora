import { type DynamicModule, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TokensModule } from '../tokens/tokens.module.js';
import type { DefaultUser } from '../users/users.dto.js';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { SessionGuard } from './session.guard.js';

@Module({})
export class AuthModule {
  static register(defaultUser: DefaultUser): DynamicModule {
    return {
      module: AuthModule,
      imports: [TokensModule, UsersModule.register(defaultUser)],
      controllers: [AuthController],
      providers: [AuthService, { provide: APP_GUARD, useClass: SessionGuard }],
    };
  }
}
