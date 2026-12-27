import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import type { Actor } from '../common/actor.js';
import {
  ACCEPTS_FILE_TOKEN,
  ACCEPTS_TOKEN,
  type ApiRequest,
  IS_PUBLIC,
  NEEDS_SESSION,
} from '../common/apiController.js';
import { readBearerToken } from '../common/bearerToken.js';
import { FileTokensService } from '../tokens/fileTokens.service.js';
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
    private readonly fileTokensService: FileTokensService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const needsSession = this.reflector.get<boolean>(NEEDS_SESSION, context.getClass());
    const isPublic = this.reflector.get<boolean>(IS_PUBLIC, context.getHandler());
    if (!needsSession || isPublic) return true;

    const request = context.switchToHttp().getRequest<ApiRequest>();
    const acceptsToken = this.reflector.get<boolean>(ACCEPTS_TOKEN, context.getClass());
    const token = acceptsToken ? readBearerToken(request) : '';
    if (token) {
      const agent =
        this.tokensService.authenticate(token) ?? this.authenticateFileToken(context, token);
      if (!agent) {
        throw new UnauthorizedException(
          'The token is wrong, expired or revoked. One from attachment_commands only uploads and ' +
            "downloads that ticket's files; call it again for a new one.",
        );
      }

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

  private authenticateFileToken(context: ExecutionContext, token: string): Actor | null {
    const accepted = this.reflector.get<boolean>(ACCEPTS_FILE_TOKEN, context.getHandler());
    const { key } = context.switchToHttp().getRequest<ApiRequest>().params;
    if (!accepted || typeof key !== 'string') return null;

    return this.fileTokensService.authenticate(token, key);
  }
}
