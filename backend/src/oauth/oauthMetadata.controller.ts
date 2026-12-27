import { Controller, Get, Req } from '@nestjs/common';
import type { OAuthMetadata, OAuthProtectedResourceMetadata } from '@modelcontextprotocol/server';
import type { Request } from 'express';
import { readBaseUrl } from '../common/baseUrl.js';
import { resourceOf } from './resource.js';

/** How a client that knows only the MCP address finds out where and how to sign in. */
@Controller('.well-known')
export class OAuthMetadataController {
  /** RFC 9728. A client looks at the path of the MCP endpoint first, then at the root. */
  @Get(['oauth-protected-resource/mcp', 'oauth-protected-resource'])
  protectedResource(@Req() request: Request): OAuthProtectedResourceMetadata {
    const baseUrl = readBaseUrl(request);

    return {
      resource: resourceOf(baseUrl),
      resource_name: 'Taskora',
      authorization_servers: [baseUrl],
      bearer_methods_supported: ['header'],
    };
  }

  /** RFC 8414. */
  @Get('oauth-authorization-server')
  authorizationServer(@Req() request: Request): OAuthMetadata {
    const baseUrl = readBaseUrl(request);

    return {
      issuer: baseUrl,
      // A page of the web app.
      authorization_endpoint: `${baseUrl}/connect`,
      token_endpoint: `${baseUrl}/oauth/token`,
      registration_endpoint: `${baseUrl}/oauth/register`,
      revocation_endpoint: `${baseUrl}/oauth/revoke`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
      revocation_endpoint_auth_methods_supported: ['none'],
      client_id_metadata_document_supported: true,
      authorization_response_iss_parameter_supported: true,
    };
  }
}
