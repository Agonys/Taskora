import { createHash, randomBytes } from 'node:crypto';

export function createSecret(prefix = ''): string {
  return `${prefix}${randomBytes(32).toString('base64url')}`;
}

// A secret is 256 random bits, so it can't be guessed and needs no slow hash. A plain hash also
// lets it be looked up.
export function hashSecret(secret: string): string {
  return createHash('sha256').update(secret).digest('hex');
}
