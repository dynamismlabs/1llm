import { db } from "@/lib/db";
import { usageLogs } from "@/lib/db/schema";
import { eq, and, gte, lte, sql, desc, count } from "drizzle-orm";

// =============================================================================
// Types
// =============================================================================

export interface UsageEvent {
  userId: string;
  clientId?: string;
  apiKeyId?: string;
  providerKeyId?: string;
  requestId: string;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  providerCost: number;
  latencyMs?: number;
  status: "success" | "error" | "rate_limited";
  errorMessage?: string;
  clientIp?: string;
}

export interface UsageSummary {
  totalTokens: number;
  totalCost: number;
  totalRequests: number;
  inputTokens: number;
  outputTokens: number;
  providerBreakdown: Array<{
    provider: string;
    tokens: number;
    cost: number;
    requests: number;
  }>;
}

export interface UsageLogEntry {
  id: string;
  requestId: string;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  providerCost: string;
  routingFee: string;
  latencyMs: number | null;
  status: string;
  errorMessage: string | null;
  clientIp: string | null;
  createdAt: Date;
}

export interface PaginatedActivityLog {
  items: UsageLogEntry[];
  total: number;
  page: number;
  perPage: number;
}

export interface ActivityLogOptions {
  page?: number;
  perPage?: number;
  provider?: string;
  model?: string;
  status?: string;
  startDate?: Date;
  endDate?: Date;
}

// =============================================================================
// Routing Fee Calculation
// =============================================================================

const ROUTING_FEE_PER_MILLION_TOKENS = 0.10;

function calculateRoutingFee(totalTokens: number): string {
  const fee = (totalTokens / 1_000_000) * ROUTING_FEE_PER_MILLION_TOKENS;
  return fee.toFixed(6);
}

// =============================================================================
// Record Usage
// =============================================================================

export async function recordUsage(event: UsageEvent): Promise<void> {
  const routingFee = calculateRoutingFee(event.totalTokens);

  await db.insert(usageLogs).values({
    userId: event.userId,
    clientId: event.clientId ?? null,
    apiKeyId: event.apiKeyId ?? null,
    providerKeyId: event.providerKeyId ?? null,
    requestId: event.requestId,
    provider: event.provider,
    model: event.model,
    inputTokens: event.inputTokens,
    outputTokens: event.outputTokens,
    totalTokens: event.totalTokens,
    providerCost: event.providerCost.toFixed(6),
    routingFee,
    latencyMs: event.latencyMs ?? null,
    status: event.status,
    errorMessage: event.errorMessage ?? null,
    clientIp: event.clientIp ?? null,
  });
}

// =============================================================================
// Usage Summary (aggregated)
// =============================================================================

export async function getUsageSummary(
  userId: string,
  startDate: Date,
  endDate: Date
): Promise<UsageSummary> {
  // Overall aggregation
  const [totals] = await db
    .select({
      totalTokens: sql<number>`coalesce(sum(${usageLogs.totalTokens}), 0)::int`,
      inputTokens: sql<number>`coalesce(sum(${usageLogs.inputTokens}), 0)::int`,
      outputTokens: sql<number>`coalesce(sum(${usageLogs.outputTokens}), 0)::int`,
      totalProviderCost: sql<number>`coalesce(sum(${usageLogs.providerCost}::numeric), 0)::float8`,
      totalRoutingFee: sql<number>`coalesce(sum(${usageLogs.routingFee}::numeric), 0)::float8`,
      totalRequests: count(),
    })
    .from(usageLogs)
    .where(
      and(
        eq(usageLogs.userId, userId),
        gte(usageLogs.createdAt, startDate),
        lte(usageLogs.createdAt, endDate)
      )
    );

  // Per-provider breakdown
  const providerRows = await db
    .select({
      provider: usageLogs.provider,
      tokens: sql<number>`coalesce(sum(${usageLogs.totalTokens}), 0)::int`,
      cost: sql<number>`coalesce(sum(${usageLogs.providerCost}::numeric) + sum(${usageLogs.routingFee}::numeric), 0)::float8`,
      requests: count(),
    })
    .from(usageLogs)
    .where(
      and(
        eq(usageLogs.userId, userId),
        gte(usageLogs.createdAt, startDate),
        lte(usageLogs.createdAt, endDate)
      )
    )
    .groupBy(usageLogs.provider);

  return {
    totalTokens: totals.totalTokens,
    totalCost: Number(totals.totalProviderCost) + Number(totals.totalRoutingFee),
    totalRequests: totals.totalRequests,
    inputTokens: totals.inputTokens,
    outputTokens: totals.outputTokens,
    providerBreakdown: providerRows.map((row) => ({
      provider: row.provider,
      tokens: row.tokens,
      cost: Number(row.cost),
      requests: row.requests,
    })),
  };
}

// =============================================================================
// Usage By App (filtered by clientId, with per-model breakdown)
// =============================================================================

export async function getUsageByApp(
  userId: string,
  appId: string,
  startDate: Date,
  endDate: Date
) {
  // Overall aggregation for this app
  const [totals] = await db
    .select({
      totalTokens: sql<number>`coalesce(sum(${usageLogs.totalTokens}), 0)::int`,
      inputTokens: sql<number>`coalesce(sum(${usageLogs.inputTokens}), 0)::int`,
      outputTokens: sql<number>`coalesce(sum(${usageLogs.outputTokens}), 0)::int`,
      totalProviderCost: sql<number>`coalesce(sum(${usageLogs.providerCost}::numeric), 0)::float8`,
      totalRoutingFee: sql<number>`coalesce(sum(${usageLogs.routingFee}::numeric), 0)::float8`,
      totalRequests: count(),
    })
    .from(usageLogs)
    .where(
      and(
        eq(usageLogs.userId, userId),
        eq(usageLogs.clientId, appId),
        gte(usageLogs.createdAt, startDate),
        lte(usageLogs.createdAt, endDate)
      )
    );

  // Per-model breakdown
  const modelRows = await db
    .select({
      provider: usageLogs.provider,
      model: usageLogs.model,
      tokens: sql<number>`coalesce(sum(${usageLogs.totalTokens}), 0)::int`,
      cost: sql<number>`coalesce(sum(${usageLogs.providerCost}::numeric) + sum(${usageLogs.routingFee}::numeric), 0)::float8`,
      requests: count(),
    })
    .from(usageLogs)
    .where(
      and(
        eq(usageLogs.userId, userId),
        eq(usageLogs.clientId, appId),
        gte(usageLogs.createdAt, startDate),
        lte(usageLogs.createdAt, endDate)
      )
    )
    .groupBy(usageLogs.provider, usageLogs.model);

  return {
    totalTokens: totals.totalTokens,
    totalCost: Number(totals.totalProviderCost) + Number(totals.totalRoutingFee),
    totalRequests: totals.totalRequests,
    inputTokens: totals.inputTokens,
    outputTokens: totals.outputTokens,
    modelBreakdown: modelRows.map((row) => ({
      provider: row.provider,
      model: row.model,
      tokens: row.tokens,
      cost: Number(row.cost),
      requests: row.requests,
    })),
  };
}

// =============================================================================
// Activity Log (paginated, filterable)
// =============================================================================

export async function getActivityLog(
  userId: string,
  options: ActivityLogOptions = {}
): Promise<PaginatedActivityLog> {
  const page = options.page ?? 1;
  const perPage = options.perPage ?? 50;
  const offset = (page - 1) * perPage;

  // Build filter conditions
  const conditions = [eq(usageLogs.userId, userId)];

  if (options.provider) {
    conditions.push(eq(usageLogs.provider, options.provider));
  }
  if (options.model) {
    conditions.push(eq(usageLogs.model, options.model));
  }
  if (options.status) {
    conditions.push(eq(usageLogs.status, options.status));
  }
  if (options.startDate) {
    conditions.push(gte(usageLogs.createdAt, options.startDate));
  }
  if (options.endDate) {
    conditions.push(lte(usageLogs.createdAt, options.endDate));
  }

  const whereClause = and(...conditions);

  // Get total count
  const [{ total }] = await db
    .select({ total: count() })
    .from(usageLogs)
    .where(whereClause);

  // Get paginated items
  const items = await db
    .select({
      id: usageLogs.id,
      requestId: usageLogs.requestId,
      provider: usageLogs.provider,
      model: usageLogs.model,
      inputTokens: usageLogs.inputTokens,
      outputTokens: usageLogs.outputTokens,
      totalTokens: usageLogs.totalTokens,
      providerCost: usageLogs.providerCost,
      routingFee: usageLogs.routingFee,
      latencyMs: usageLogs.latencyMs,
      status: usageLogs.status,
      errorMessage: usageLogs.errorMessage,
      clientIp: usageLogs.clientIp,
      createdAt: usageLogs.createdAt,
    })
    .from(usageLogs)
    .where(whereClause)
    .orderBy(desc(usageLogs.createdAt))
    .limit(perPage)
    .offset(offset);

  return {
    items,
    total,
    page,
    perPage,
  };
}

// =============================================================================
// CSV Export
// =============================================================================

export async function exportCsv(
  userId: string,
  startDate: Date,
  endDate: Date
): Promise<string> {
  const rows = await db
    .select({
      createdAt: usageLogs.createdAt,
      requestId: usageLogs.requestId,
      provider: usageLogs.provider,
      model: usageLogs.model,
      inputTokens: usageLogs.inputTokens,
      outputTokens: usageLogs.outputTokens,
      totalTokens: usageLogs.totalTokens,
      providerCost: usageLogs.providerCost,
      routingFee: usageLogs.routingFee,
      status: usageLogs.status,
      latencyMs: usageLogs.latencyMs,
    })
    .from(usageLogs)
    .where(
      and(
        eq(usageLogs.userId, userId),
        gte(usageLogs.createdAt, startDate),
        lte(usageLogs.createdAt, endDate)
      )
    )
    .orderBy(desc(usageLogs.createdAt));

  const header =
    "Date,Request ID,Provider,Model,Input Tokens,Output Tokens,Total Tokens,Provider Cost,Routing Fee,Status,Latency (ms)";

  const lines = rows.map((row) => {
    const date = row.createdAt.toISOString();
    const latency = row.latencyMs !== null ? String(row.latencyMs) : "";
    return [
      date,
      row.requestId,
      row.provider,
      row.model,
      String(row.inputTokens),
      String(row.outputTokens),
      String(row.totalTokens),
      row.providerCost,
      row.routingFee,
      row.status,
      latency,
    ].join(",");
  });

  return [header, ...lines].join("\n");
}
