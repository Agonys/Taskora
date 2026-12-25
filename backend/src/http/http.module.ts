import {
  type DynamicModule,
  Inject,
  type MiddlewareConsumer,
  Module,
  type NestModule,
  type OnModuleInit,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import { APP_FILTER, APP_PIPE, HttpAdapterHost } from '@nestjs/core';
import { DomainError } from '../common/errors.js';
import { explainTooLargeBody } from './bodyLimit.js';
import { DomainErrorFilter } from './domainError.filter.js';
import { refuseOtherOrigins } from './origin.js';
import { serveWebPage } from './webPage.js';

/** Injection token for the folder of the built web page. */
const WEB_ROOT = Symbol('WEB_ROOT');

/** What applies to every request: the origin check, size limit, validation, errors and web page. */
@Module({})
export class HttpModule implements NestModule, OnModuleInit {
  static register(webRoot: string): DynamicModule {
    return {
      module: HttpModule,
      providers: [
        { provide: WEB_ROOT, useValue: webRoot },
        { provide: APP_FILTER, useClass: DomainErrorFilter },
        {
          provide: APP_PIPE,
          useValue: new StandardSchemaValidationPipe({ exceptionFactory: toDomainError }),
        },
      ],
    };
  }

  constructor(
    @Inject(WEB_ROOT) private readonly webRoot: string,
    private readonly adapterHost: HttpAdapterHost,
  ) {}

  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(refuseOtherOrigins).forRoutes('{*path}');
  }

  // Added after the routes, so it only answers what they didn't. Not a middleware as above,
  // because Nest strips the address from a request before handing it to one.
  onModuleInit(): void {
    // Also has to come before Nest's own error handling, which is added after this.
    this.adapterHost.httpAdapter.use(explainTooLargeBody);
    this.adapterHost.httpAdapter.use(serveWebPage(this.webRoot));
  }
}

function toDomainError(issues: readonly { message: string; path?: readonly unknown[] }[]) {
  const messages = issues.map(({ message, path = [] }) => {
    const field = path.join('.');

    return field ? `${field}: ${message}` : message;
  });

  return new DomainError('invalid', messages.join('; '));
}
