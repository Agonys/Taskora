import { type DynamicModule, Module } from '@nestjs/common';
import { DEFAULT_USER_NAME, UsersService } from './users.service.js';

@Module({})
export class UsersModule {
  static register(defaultUserName: string): DynamicModule {
    return {
      module: UsersModule,
      providers: [{ provide: DEFAULT_USER_NAME, useValue: defaultUserName }, UsersService],
      exports: [UsersService],
    };
  }
}
