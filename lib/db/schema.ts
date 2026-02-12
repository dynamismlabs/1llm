import { sql } from 'drizzle-orm';
import {
  pgTable,
  text,
  timestamp,
  boolean,
  integer,
  uuid,
  bigint,
  decimal,
  jsonb,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// =============================================================================
// Better Auth Core Tables
// =============================================================================

export const user = pgTable('user', {
  id: uuid('id')
    .primaryKey()
    .default(sql`uuidv7()`),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  name: text('name'),
  image: text('image'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  // Extension fields
  stripeCustomerId: text('stripe_customer_id'),
  freeTokensUsed: bigint('free_tokens_used', { mode: 'number' }).notNull().default(0),
});

export const session = pgTable('session', {
  id: uuid('id')
    .primaryKey()
    .default(sql`uuidv7()`),
  userId: uuid('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  token: text('token').notNull().unique(),
  expiresAt: timestamp('expires_at').notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const account = pgTable('account', {
  id: uuid('id')
    .primaryKey()
    .default(sql`uuidv7()`),
  userId: uuid('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  accessTokenExpiresAt: timestamp('access_token_expires_at'),
  refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
  scope: text('scope'),
  idToken: text('id_token'),
  password: text('password'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const verification = pgTable('verification', {
  id: uuid('id')
    .primaryKey()
    .default(sql`uuidv7()`),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

// =============================================================================
// Better Auth OAuth Provider Plugin Tables
// =============================================================================

export const jwks = pgTable('jwks', {
  id: uuid('id')
    .primaryKey()
    .default(sql`uuidv7()`),
  publicKey: text('public_key').notNull(),
  privateKey: text('private_key').notNull(),
  createdAt: timestamp('created_at').notNull(),
  expiresAt: timestamp('expires_at'),
});

export const oauthClient = pgTable('oauth_client', {
  id: uuid('id')
    .primaryKey()
    .default(sql`uuidv7()`),
  clientId: text('client_id').notNull().unique(),
  clientSecret: text('client_secret'),
  disabled: boolean('disabled').default(false),
  skipConsent: boolean('skip_consent'),
  enableEndSession: boolean('enable_end_session'),
  scopes: text('scopes').array(),
  userId: uuid('user_id').references(() => user.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at'),
  updatedAt: timestamp('updated_at'),
  name: text('name'),
  uri: text('uri'),
  icon: text('icon'),
  contacts: text('contacts').array(),
  tos: text('tos'),
  policy: text('policy'),
  softwareId: text('software_id'),
  softwareVersion: text('software_version'),
  softwareStatement: text('software_statement'),
  redirectUris: text('redirect_uris').array().notNull(),
  postLogoutRedirectUris: text('post_logout_redirect_uris').array(),
  tokenEndpointAuthMethod: text('token_endpoint_auth_method'),
  grantTypes: text('grant_types').array(),
  responseTypes: text('response_types').array(),
  public: boolean('public'),
  type: text('type'),
  referenceId: text('reference_id'),
  metadata: jsonb('metadata'),
});

export const oauthRefreshToken = pgTable('oauth_refresh_token', {
  id: uuid('id')
    .primaryKey()
    .default(sql`uuidv7()`),
  token: text('token').notNull(),
  clientId: text('client_id')
    .notNull()
    .references(() => oauthClient.clientId, { onDelete: 'cascade' }),
  sessionId: uuid('session_id').references(() => session.id, { onDelete: 'set null' }),
  userId: uuid('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  referenceId: text('reference_id'),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at'),
  revoked: timestamp('revoked'),
  scopes: text('scopes').array().notNull(),
});

export const oauthAccessToken = pgTable('oauth_access_token', {
  id: uuid('id')
    .primaryKey()
    .default(sql`uuidv7()`),
  token: text('token').unique(),
  clientId: text('client_id')
    .notNull()
    .references(() => oauthClient.clientId, { onDelete: 'cascade' }),
  sessionId: uuid('session_id').references(() => session.id, { onDelete: 'set null' }),
  userId: uuid('user_id').references(() => user.id, { onDelete: 'cascade' }),
  referenceId: text('reference_id'),
  refreshId: uuid('refresh_id').references(() => oauthRefreshToken.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at'),
  scopes: text('scopes').array().notNull(),
});

export const oauthConsent = pgTable('oauth_consent', {
  id: uuid('id')
    .primaryKey()
    .default(sql`uuidv7()`),
  clientId: text('client_id')
    .notNull()
    .references(() => oauthClient.clientId, { onDelete: 'cascade' }),
  userId: uuid('user_id').references(() => user.id, { onDelete: 'cascade' }),
  referenceId: text('reference_id'),
  scopes: text('scopes').array().notNull(),
  createdAt: timestamp('created_at'),
  updatedAt: timestamp('updated_at'),
});

// =============================================================================
// Provider Keys (Encrypted API Key Vault)
// =============================================================================

export const providerKeys = pgTable('provider_keys', {
  id: uuid('id')
    .primaryKey()
    .default(sql`uuidv7()`),
  userId: uuid('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  provider: text('provider').notNull(), // openai, anthropic, google, groq, mistral, perplexity, together, cohere
  nickname: text('nickname').notNull(),
  encryptedKey: text('encrypted_key').notNull(),
  iv: text('iv').notNull(),
  authTag: text('auth_tag').notNull(),
  keyVersion: integer('key_version').notNull().default(1),
  status: text('status').notNull().default('pending'), // verified, invalid, pending
  lastVerifiedAt: timestamp('last_verified_at'),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

// =============================================================================
// App Key Permissions (per user-app connection)
// Plugin manages oauthClient table; clientId is a plain text reference.
// =============================================================================

export const appKeyPermissions = pgTable('app_key_permissions', {
  id: uuid('id')
    .primaryKey()
    .default(sql`uuidv7()`),
  userId: uuid('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  clientId: text('client_id').notNull(),
  providerKeyId: uuid('provider_key_id')
    .notNull()
    .references(() => providerKeys.id, { onDelete: 'cascade' }),
  enabled: boolean('enabled').notNull().default(true),
  isDefault: boolean('is_default').notNull().default(false),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

// =============================================================================
// 1LLM API Keys (direct access)
// =============================================================================

export const apiKeys = pgTable('api_keys', {
  id: uuid('id')
    .primaryKey()
    .default(sql`uuidv7()`),
  userId: uuid('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  keyHash: text('key_hash').notNull(),
  keyPrefix: text('key_prefix').notNull(),
  lastUsedAt: timestamp('last_used_at'),
  expiresAt: timestamp('expires_at'),
  revokedAt: timestamp('revoked_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// =============================================================================
// API Key → Provider Key Bindings
// =============================================================================

export const apiKeyProviderKeys = pgTable(
  'api_key_provider_keys',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`uuidv7()`),
    apiKeyId: uuid('api_key_id')
      .notNull()
      .references(() => apiKeys.id, { onDelete: 'cascade' }),
    providerKeyId: uuid('provider_key_id')
      .notNull()
      .references(() => providerKeys.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('api_key_provider_keys_unique_idx').on(table.apiKeyId, table.providerKeyId),
  ],
);

// =============================================================================
// Usage Logs (audit + metering)
// =============================================================================

export const usageLogs = pgTable(
  'usage_logs',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`uuidv7()`),
    userId: uuid('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    clientId: text('client_id'),
    apiKeyId: uuid('api_key_id').references(() => apiKeys.id, {
      onDelete: 'set null',
    }),
    providerKeyId: uuid('provider_key_id').references(() => providerKeys.id, {
      onDelete: 'set null',
    }),
    requestId: text('request_id').notNull(),
    provider: text('provider').notNull(),
    model: text('model').notNull(),
    inputTokens: integer('input_tokens').notNull().default(0),
    outputTokens: integer('output_tokens').notNull().default(0),
    totalTokens: integer('total_tokens').notNull().default(0),
    providerCost: decimal('provider_cost', { precision: 12, scale: 6 }).notNull().default('0'),
    routingFee: decimal('routing_fee', { precision: 12, scale: 6 }).notNull().default('0'),
    latencyMs: integer('latency_ms'),
    status: text('status').notNull().default('success'), // success, error, rate_limited
    errorMessage: text('error_message'),
    clientIp: text('client_ip'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [uniqueIndex('usage_logs_request_id_idx').on(table.requestId)],
);

// =============================================================================
// User Settings
// =============================================================================

export const userSettings = pgTable('user_settings', {
  id: uuid('id')
    .primaryKey()
    .default(sql`uuidv7()`),
  userId: uuid('user_id')
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: 'cascade' }),
  globalRateLimitTokensPerMin: integer('global_rate_limit_tokens_per_min').notNull().default(10000),
  globalRateLimitCostPerDay: decimal('global_rate_limit_cost_per_day', {
    precision: 10,
    scale: 2,
  })
    .notNull()
    .default('50.00'),
  notifyUsageAlerts: boolean('notify_usage_alerts').notNull().default(true),
  notifyKeyExpiration: boolean('notify_key_expiration').notNull().default(true),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

// =============================================================================
// App Rate Limit Overrides
// =============================================================================

export const appRateLimits = pgTable(
  'app_rate_limits',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`uuidv7()`),
    userId: uuid('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    clientId: text('client_id').notNull(),
    maxTokensPerMin: integer('max_tokens_per_min'),
    maxCostPerDay: decimal('max_cost_per_day', { precision: 10, scale: 2 }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [uniqueIndex('app_rate_limits_user_client_idx').on(table.userId, table.clientId)],
);

// =============================================================================
// Stripe Events (idempotency)
// =============================================================================

export const stripeEvents = pgTable('stripe_events', {
  id: uuid('id')
    .primaryKey()
    .default(sql`uuidv7()`),
  eventId: text('event_id').notNull().unique(),
  type: text('type').notNull(),
  processedAt: timestamp('processed_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});
