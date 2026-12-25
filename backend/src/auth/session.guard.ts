import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type ApiRequest, IS_PUBLIC, NEEDS_SESSION } from '../common/apiController.js';
import { AuthService } from './auth.service.js';
import { readSessionCookie } from './sessionCookie.js';

/** Guards the `@ApiController` routes; other routes, such as MCP, check their callers themselves. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const needsSession = this.reflector.get<boolean>(NEEDS_SESSION, context.getClass());
    const isPublic = this.reflector.get<boolean>(IS_PUBLIC, context.getHandler());
    if (!needsSession || isPublic) return true;

    const request = context.switchToHttp().getRequest<ApiRequest>();
    const secret = readSessionCookie(request);
    const actor = secret && this.authService.authenticate(secret);
    if (!secret || !actor) throw new UnauthorizedException('Log in first.');

    request.actor = actor;
    request.sessionSecret = secret;
    return true;
  }
}
