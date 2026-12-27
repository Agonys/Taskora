import { Body, Get, HttpCode, Post, Put, Req, Res } from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse } from '@nestjs/swagger';
import type { Response } from 'express';
import type { Actor } from '../common/actor.js';
import { ApiController, type ApiRequest, CurrentActor, Public } from '../common/apiController.js';
import type {
  ChangePasswordDto,
  LoginDto,
  SetupDto,
  SetupStateDto,
  UserDto,
} from '../users/users.dto.js';
import { UsersService } from '../users/users.service.js';
import {
  changePasswordSchema,
  loginSchema,
  setupSchema,
  setupStateSchema,
  userSchema,
} from './auth.api.dto.js';
import { AuthService } from './auth.service.js';
import { clearSessionCookie, setSessionCookie } from './sessionCookie.js';

@ApiController('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
  ) {}

  @Public()
  @Get('setup')
  @ApiOkResponse({ standardSchema: setupStateSchema })
  setupState(): SetupStateDto {
    return this.usersService.getSetupState();
  }

  /** Open to anyone, but only until a password exists. */
  @Public()
  @Post('setup')
  @HttpCode(200)
  @ApiOkResponse({ standardSchema: userSchema })
  async setUp(
    @Body({ schema: setupSchema }) body: SetupDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<UserDto> {
    const { secret, user } = await this.authService.setUp(body);
    setSessionCookie(response, secret);

    return user;
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @ApiOkResponse({ standardSchema: userSchema })
  async logIn(
    @Body({ schema: loginSchema }) body: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<UserDto> {
    const { secret, user } = await this.authService.logIn(body);
    setSessionCookie(response, secret);

    return user;
  }

  @Post('logout')
  @HttpCode(204)
  @ApiNoContentResponse()
  logOut(@Req() request: ApiRequest, @Res({ passthrough: true }) response: Response): void {
    this.authService.logOut(request.sessionSecret ?? '');
    clearSessionCookie(response);
  }

  @Get('me')
  @ApiOkResponse({ standardSchema: userSchema })
  me(@CurrentActor() actor: Actor): UserDto {
    return this.usersService.get(actor);
  }

  @Put('password')
  @HttpCode(204)
  @ApiNoContentResponse()
  async changePassword(
    @CurrentActor() actor: Actor,
    @Req() request: ApiRequest,
    @Body({ schema: changePasswordSchema }) body: ChangePasswordDto,
  ): Promise<void> {
    await this.authService.changePassword(actor, request.sessionSecret ?? '', body);
  }
}
