const LOOPBACK_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

/** A code may only be sent over HTTPS, or to a program on this computer. */
export function isSafeRedirectUri(uri: string): boolean {
  const url = URL.parse(uri);
  if (!url || url.hash || url.username || url.password) return false;

  return url.protocol === 'https:' || isLoopback(url);
}

/**
 * Whether the address is exactly one of the client's own. Only the port of a loopback address may
 * differ, because a program on this computer listens on whichever is free (RFC 8252, 7.3).
 */
export function isRegistered(uri: string, registered: readonly string[]): boolean {
  if (registered.includes(uri)) return true;

  const url = URL.parse(uri);
  if (!url || !isLoopback(url)) return false;

  return registered.some((other) => withoutPort(other) === withoutPort(uri));
}

function isLoopback({ protocol, hostname }: URL): boolean {
  return protocol === 'http:' && LOOPBACK_HOSTS.includes(hostname);
}

function withoutPort(uri: string): string | undefined {
  const url = URL.parse(uri);
  if (!url) return undefined;

  url.port = '';
  return url.href;
}
