import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { tokens } from '../tokens/tokens.schema.js';

/** Clients that registered themselves, because they have no metadata document online. */
export const oauthClients = sqliteTable('oauth_clients', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  redirectUris: text('redirect_uris', { mode: 'json' }).$type<string[]>().notNull(),
  createdAt: text('created_at').notNull(),
});

/** What a connection was given to prove itself: an access token and the refresh token for the next. */
export const oauthTokens = sqliteTable('oauth_tokens', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  connectionId: integer('connection_id')
    .notNull()
    .references(() => tokens.id),
  clientId: text('client_id').notNull(),
  accessHash: text('access_hash').notNull().unique(),
  accessExpiresAt: text('access_expires_at').notNull(),
  refreshHash: text('refresh_hash').notNull().unique(),
  // Set when the refresh token was used. Kept a while, to notice when a stolen one is used again.
  refreshedAt: text('refreshed_at'),
});
