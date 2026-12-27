import {
  applyDecorators,
  Controller,
  createParamDecorator,
  type ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import { ApiCookieAuth, ApiDefaultResponse } from '@nestjs/swagger';
import type { Request } from 'express';
import type { Actor } from './actor.js';
import { apiErrorSchema } from './api.dto.js';

export const NEEDS_SESSION = 'needsSession';
export const IS_PUBLIC = 'isPublic';
export const ACCEPTS_TOKEN = 'acceptsToken';
export const ACCEPTS_FILE_TOKEN = 'acceptsFileToken';

/** A request that the session guard has let through. */
export interface ApiRequest extends Request {
  actor?: Actor;
  sessionSecret?: string;
}

/** A controller under `/api`, where every route needs a logged-in user unless it is `@Public()`. */
export function ApiController(path: string): ClassDecorator {
  return applyDecorators(
    Controller(`api/${path}`),
    SetMetadata(NEEDS_SESSION, true),
    ApiCookieAuth(),
    ApiDefaultResponse({ description: 'Refused', standardSchema: apiErrorSchema }),
  );
}

export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Lets agents call the controller with their bearer token, besides the web page's session. */
export const AcceptsToken = () => SetMetadata(ACCEPTS_TOKEN, true);

/**
 * Also lets in a short-lived token for the files of the ticket in the route's `:key`. The controller
 * needs `@AcceptsToken()` too.
 */
export const AcceptsFileToken = () => SetMetadata(ACCEPTS_FILE_TOKEN, true);

export const CurrentActor = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const { actor } = context.switchToHttp().getRequest<ApiRequest>();
  // Only a controller without `@ApiController` gets here.
  if (!actor) throw new Error('No actor: the route is not behind the session guard.');

  return actor;
});
