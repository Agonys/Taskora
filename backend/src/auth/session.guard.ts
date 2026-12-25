import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import {
  ACCEPTS_TOKEN,
  type ApiRequest,
  IS_PUBLIC,
  NEEDS_SESSION,
} from '../common/apiController.js';
import { readBearerToken } from '../common/bearerToken.js';
import { TokensService } from '../tokens/tokens.service.js';
import { AuthService } from './auth.service.js';
import { readSessionCookie, setSessionCookie } from './sessionCookie.js';

/** Guards the `@ApiController` routes; other routes, such as MCP, check their callers themselves. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService,
    private readonly tokensService: TokensService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const needsSession = this.reflector.get<boolean>(NEEDS_SESSION, context.getClass());
    const isPublic = this.reflector.get<boolean>(IS_PUBLIC, context.getHandler());
    if (!needsSession || isPublic) return true;

    const request = context.switchToHttp().getRequest<ApiRequest>();
    const acceptsToken = this.reflector.get<boolean>(ACCEPTS_TOKEN, context.getClass());
    const token = acceptsToken ? readBearerToken(request) : '';
    if (token) {
      const agent = this.tokensService.authenticate(token);
      if (!agent) throw new UnauthorizedException('The token is wrong or revoked.');

      request.actor = agent;
      return true;
    }

    const secret = readSessionCookie(request);
    const authentication = secret && this.authService.authenticate(secret);
    if (!secret || !authentication) throw new UnauthorizedException('Log in first.');

    if (authentication.renewed) {
      setSessionCookie(context.switchToHttp().getResponse<Response>(), secret);
    }
    request.actor = authentication.actor;
    request.sessionSecret = secret;
    return true;
  }
}
