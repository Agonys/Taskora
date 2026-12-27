import { OAuthError, OAuthErrorCode } from '@modelcontextprotocol/server';

/** What tokens are issued for: this server's MCP endpoint, at the address it was called by. */
export function resourceOf(baseUrl: string): string {
  return `${baseUrl}/mcp`;
}

/** Refuses to issue a token that the client means to use at another server. */
export function requireOwnResource(resource: string | undefined, baseUrl: string): void {
  // Older clients name none.
  if (resource === undefined || URL.parse(resource)?.href === resourceOf(baseUrl)) return;

  throw new OAuthError(
    OAuthErrorCode.InvalidTarget,
    `Tokens are only issued for ${resourceOf(baseUrl)}.`,
  );
}
