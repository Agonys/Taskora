import { type DynamicModule, Module } from '@nestjs/common';
import type { DefaultUser } from './users.dto.js';
import { DEFAULT_USER, UsersService } from './users.service.js';

@Module({})
export class UsersModule {
  static register(defaultUser: DefaultUser): DynamicModule {
    return {
      module: UsersModule,
      providers: [{ provide: DEFAULT_USER, useValue: defaultUser }, UsersService],
      exports: [UsersService],
    };
  }
}
