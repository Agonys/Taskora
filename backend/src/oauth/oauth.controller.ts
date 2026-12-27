import { Body, Controller, Header, HttpCode, Post, Req, UseFilters } from '@nestjs/common';
import type { Request } from 'express';
import { readBaseUrl } from '../common/baseUrl.js';
import { ClientsService } from './clients.service.js';
import { registerClientSchema, revokeSchema, tokenRequestSchema } from './oauth.api.dto.js';
import type {
  RegisterClientDto,
  RevokeDto,
  TokenRequestDto,
  TokenResponseDto,
} from './oauth.dto.js';
import { OAuthErrorFilter } from './oauthError.filter.js';
import { OAuthTokensService } from './oauthTokens.service.js';

/** What clients call themselves, without the user. A code or token is what lets them in. */
@Controller('oauth')
@UseFilters(OAuthErrorFilter)
export class OAuthController {
  constructor(
    private readonly clientsService: ClientsService,
    private readonly oauthTokensService: OAuthTokensService,
  ) {}

  /** RFC 7591. */
  @Post('register')
  @Header('Cache-Control', 'no-store')
  register(@Body({ schema: registerClientSchema }) body: RegisterClientDto) {
    const { id, name, redirectUris } = this.clientsService.register(body);

    return {
      client_id: id,
      client_name: name,
      redirect_uris: redirectUris,
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    };
  }

  @Post('token')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  token(
    @Body({ schema: tokenRequestSchema }) body: TokenRequestDto,
    @Req() request: Request,
  ): TokenResponseDto {
    return this.oauthTokensService.exchange(body, readBaseUrl(request));
  }

  /** RFC 7009. An unknown token is no error. */
  @Post('revoke')
  @HttpCode(200)
  revoke(@Body({ schema: revokeSchema }) body: RevokeDto): void {
    this.oauthTokensService.revoke(body);
  }
}
