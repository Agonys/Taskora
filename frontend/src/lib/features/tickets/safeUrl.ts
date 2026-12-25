const SAFE_PROTOCOLS = new Set(['http:', 'https:']);

/** The address if it is safe to make clickable, otherwise `null`. */
export function safeUrl(value: string): string | null {
  const url = URL.parse(value);

  return url && SAFE_PROTOCOLS.has(url.protocol) ? url.href : null;
}
