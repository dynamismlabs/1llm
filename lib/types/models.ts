import type { InferSelectModel, InferInsertModel } from "drizzle-orm";
import * as schema from "@/lib/db/schema";

export type User = InferSelectModel<typeof schema.user>;
export type NewUser = InferInsertModel<typeof schema.user>;
export type Session = InferSelectModel<typeof schema.session>;
export type ProviderKey = InferSelectModel<typeof schema.providerKeys>;
export type NewProviderKey = InferInsertModel<typeof schema.providerKeys>;
export type AppKeyPermission = InferSelectModel<typeof schema.appKeyPermissions>;
export type ApiKey = InferSelectModel<typeof schema.apiKeys>;
export type NewApiKey = InferInsertModel<typeof schema.apiKeys>;
export type UsageLog = InferSelectModel<typeof schema.usageLogs>;
export type NewUsageLog = InferInsertModel<typeof schema.usageLogs>;
export type UserSettings = InferSelectModel<typeof schema.userSettings>;
export type AppRateLimit = InferSelectModel<typeof schema.appRateLimits>;
export type StripeEvent = InferSelectModel<typeof schema.stripeEvents>;
