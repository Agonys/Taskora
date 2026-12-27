import { type DynamicModule, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import { type Database, openDatabase } from './database.js';

export { openDatabase };
export type { Database };

/** Injection token for the Drizzle database. */
export const DATABASE = Symbol('DATABASE');

@Module({})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  static register(path: string): DynamicModule {
    return {
      module: DatabaseModule,
      global: true,
      providers: [{ provide: DATABASE, useFactory: () => openDatabase(path) }],
      exports: [DATABASE],
    };
  }

  onApplicationShutdown(): void {
    this.database.$client.close();
  }
}
