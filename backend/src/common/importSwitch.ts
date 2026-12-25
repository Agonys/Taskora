import { type DynamicModule, Module } from '@nestjs/common';

/** Injection token for `ALLOW_IMPORT`: whether old dates and authors are accepted. */
export const ALLOW_IMPORT = Symbol('ALLOW_IMPORT');

@Module({})
export class ImportSwitchModule {
  static register(allowImport: boolean): DynamicModule {
    return {
      module: ImportSwitchModule,
      global: true,
      providers: [{ provide: ALLOW_IMPORT, useValue: allowImport }],
      exports: [ALLOW_IMPORT],
    };
  }
}
