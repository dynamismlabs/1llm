"use client"

import { useEffect, useState, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Activity, CreditCard, Key, Smartphone, Loader2 } from "lucide-react"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface UsageSummary {
  totalTokens: number
  totalCost: number
  totalRequests: number
  inputTokens: number
  outputTokens: number
  providerBreakdown: Array<{
    provider: string
    tokens: number
    cost: number
    requests: number
  }>
}

interface UsageResponse {
  summary: UsageSummary
  keyCount: number
  appCount: number
}

interface ActivityItem {
  id: string
  requestId: string
  provider: string
  model: string
  inputTokens: number
  outputTokens: number
  totalTokens: number
  providerCost: string
  routingFee: string
  latencyMs: number | null
  status: string
  errorMessage: string | null
  clientIp: string | null
  createdAt: string
}

interface ActivityResponse {
  items: ActivityItem[]
  total: number
  page: number
  perPage: number
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatNumber(n: number): string {
  if (n >= 1_000_000_000) return (n / 1_000_000_000).toFixed(2) + "B"
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(2) + "M"
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K"
  return n.toLocaleString()
}

function formatCost(cost: number): string {
  if (cost === 0) return "$0.00"
  if (cost < 0.01) return "<$0.01"
  return "$" + cost.toFixed(2)
}

function formatCostPrecise(cost: number): string {
  if (cost === 0) return "$0.00"
  if (cost < 0.001) return "<$0.001"
  return "$" + cost.toFixed(4)
}

function formatRelativeTime(dateStr: string): string {
  const date = new Date(dateStr)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffSec = Math.floor(diffMs / 1000)
  const diffMin = Math.floor(diffSec / 60)
  const diffHr = Math.floor(diffMin / 60)
  const diffDay = Math.floor(diffHr / 24)

  if (diffSec < 60) return "just now"
  if (diffMin < 60) return `${diffMin}m ago`
  if (diffHr < 24) return `${diffHr}h ago`
  if (diffDay < 7) return `${diffDay}d ago`

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function formatDelta(delta: number): string {
  if (delta === 0) return "No change"
  const sign = delta > 0 ? "+" : ""
  return `${sign}${delta.toFixed(1)}% from last period`
}

// ---------------------------------------------------------------------------
// Skeleton components
// ---------------------------------------------------------------------------

function CardSkeleton() {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <div className="h-4 w-24 animate-pulse rounded bg-muted" />
        <div className="h-4 w-4 animate-pulse rounded bg-muted" />
      </CardHeader>
      <CardContent>
        <div className="h-7 w-32 animate-pulse rounded bg-muted mb-1" />
        <div className="h-3 w-40 animate-pulse rounded bg-muted" />
      </CardContent>
    </Card>
  )
}

function TableRowSkeleton() {
  return (
    <TableRow>
      <TableCell><div className="h-4 w-16 animate-pulse rounded bg-muted" /></TableCell>
      <TableCell><div className="h-4 w-20 animate-pulse rounded bg-muted" /></TableCell>
      <TableCell><div className="h-4 w-16 animate-pulse rounded bg-muted" /></TableCell>
      <TableCell><div className="h-5 w-24 animate-pulse rounded bg-muted" /></TableCell>
      <TableCell><div className="h-4 w-20 animate-pulse rounded bg-muted" /></TableCell>
      <TableCell><div className="h-4 w-14 animate-pulse rounded bg-muted" /></TableCell>
      <TableCell><div className="h-4 w-14 animate-pulse rounded bg-muted" /></TableCell>
    </TableRow>
  )
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const ACTIVITY_PER_PAGE = 20

const PROVIDER_OPTIONS = [
  { value: "__all__", label: "All Providers" },
  { value: "openai", label: "OpenAI" },
  { value: "anthropic", label: "Anthropic" },
  { value: "google", label: "Google" },
  { value: "mistral", label: "Mistral" },
  { value: "cohere", label: "Cohere" },
]

const STATUS_OPTIONS = [
  { value: "__all__", label: "All Statuses" },
  { value: "success", label: "Success" },
  { value: "error", label: "Error" },
  { value: "rate_limited", label: "Rate Limited" },
]

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function DashboardPage() {
  // Summary state
  const [summaryLoading, setSummaryLoading] = useState(true)
  const [summary, setSummary] = useState<UsageSummary | null>(null)
  const [keyCount, setKeyCount] = useState(0)
  const [appCount, setAppCount] = useState(0)

  // Previous period for delta calculations
  const [prevSummary, setPrevSummary] = useState<UsageSummary | null>(null)

  // Activity state
  const [activityLoading, setActivityLoading] = useState(true)
  const [activityItems, setActivityItems] = useState<ActivityItem[]>([])
  const [activityTotal, setActivityTotal] = useState(0)
  const [activityPage, setActivityPage] = useState(1)
  const [loadingMore, setLoadingMore] = useState(false)

  // Filters
  const [providerFilter, setProviderFilter] = useState("__all__")
  const [statusFilter, setStatusFilter] = useState("__all__")

  // --------------------------------------------------------------------------
  // Fetch usage summary (current + previous period for deltas)
  // --------------------------------------------------------------------------

  const fetchSummary = useCallback(async () => {
    setSummaryLoading(true)
    try {
      const now = new Date()
      const currentStart = new Date(now.getFullYear(), now.getMonth(), 1)

      // Previous period: last month
      const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)
      const prevEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59)

      const [currentRes, prevRes] = await Promise.all([
        fetch(`/api/usage?startDate=${currentStart.toISOString()}&endDate=${now.toISOString()}`),
        fetch(`/api/usage?startDate=${prevStart.toISOString()}&endDate=${prevEnd.toISOString()}`),
      ])

      if (currentRes.ok) {
        const data: UsageResponse = await currentRes.json()
        setSummary(data.summary)
        setKeyCount(data.keyCount)
        setAppCount(data.appCount)
      }

      if (prevRes.ok) {
        const prevData: UsageResponse = await prevRes.json()
        setPrevSummary(prevData.summary)
      }
    } catch {
      // Silently handle errors - cards will show zero state
    } finally {
      setSummaryLoading(false)
    }
  }, [])

  // --------------------------------------------------------------------------
  // Fetch activity log
  // --------------------------------------------------------------------------

  const fetchActivity = useCallback(
    async (page: number, append: boolean = false) => {
      if (append) {
        setLoadingMore(true)
      } else {
        setActivityLoading(true)
      }

      try {
        const params = new URLSearchParams({
          page: String(page),
          perPage: String(ACTIVITY_PER_PAGE),
        })

        if (providerFilter !== "__all__") {
          params.set("provider", providerFilter)
        }
        if (statusFilter !== "__all__") {
          params.set("status", statusFilter)
        }

        const res = await fetch(`/api/usage/activity?${params.toString()}`)
        if (res.ok) {
          const data: ActivityResponse = await res.json()
          if (append) {
            setActivityItems((prev) => [...prev, ...data.items])
          } else {
            setActivityItems(data.items)
          }
          setActivityTotal(data.total)
          setActivityPage(data.page)
        }
      } catch {
        // Silently handle errors
      } finally {
        setActivityLoading(false)
        setLoadingMore(false)
      }
    },
    [providerFilter, statusFilter]
  )

  // --------------------------------------------------------------------------
  // Effects
  // --------------------------------------------------------------------------

  useEffect(() => {
    fetchSummary()
  }, [fetchSummary])

  useEffect(() => {
    setActivityItems([])
    setActivityPage(1)
    fetchActivity(1)
  }, [fetchActivity])

  // --------------------------------------------------------------------------
  // Computed deltas
  // --------------------------------------------------------------------------

  function calcDelta(current: number, previous: number): number {
    if (previous === 0) return current > 0 ? 100 : 0
    return ((current - previous) / previous) * 100
  }

  const tokensDelta =
    summary && prevSummary
      ? calcDelta(summary.totalTokens, prevSummary.totalTokens)
      : 0
  const costDelta =
    summary && prevSummary
      ? calcDelta(summary.totalCost, prevSummary.totalCost)
      : 0

  // --------------------------------------------------------------------------
  // Handlers
  // --------------------------------------------------------------------------

  function handleLoadMore() {
    const nextPage = activityPage + 1
    fetchActivity(nextPage, true)
  }

  const hasMore = activityItems.length < activityTotal

  // --------------------------------------------------------------------------
  // Render
  // --------------------------------------------------------------------------

  return (
    <div className="flex flex-col gap-6 p-6">
      <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {summaryLoading ? (
          <>
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </>
        ) : (
          <>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Tokens</CardTitle>
                <Activity className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {summary ? formatNumber(summary.totalTokens) : "0"}
                </div>
                <p className="text-xs text-muted-foreground">
                  {summary && prevSummary ? formatDelta(tokensDelta) : "Current billing cycle"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Monthly Cost</CardTitle>
                <CreditCard className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {summary ? formatCost(summary.totalCost) : "$0.00"}
                </div>
                <p className="text-xs text-muted-foreground">
                  {summary && prevSummary ? formatDelta(costDelta) : "Current billing cycle"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Stored Keys</CardTitle>
                <Key className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{keyCount}</div>
                <p className="text-xs text-muted-foreground">
                  {keyCount === 1 ? "1 provider key" : `${keyCount} provider keys`}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Connected Apps</CardTitle>
                <Smartphone className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{appCount}</div>
                <p className="text-xs text-muted-foreground">
                  {appCount === 1 ? "1 connected app" : `${appCount} connected apps`}
                </p>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Activity Log */}
      <Card className="flex-1">
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>Recent Activity</CardTitle>
            <div className="flex gap-2">
              <Select value={providerFilter} onValueChange={(value) => setProviderFilter(value ?? "__all__")}>
                <SelectTrigger size="sm">
                  <SelectValue placeholder="All Providers" />
                </SelectTrigger>
                <SelectContent>
                  {PROVIDER_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value ?? "__all__")}>
                <SelectTrigger size="sm">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {activityLoading ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>Provider</TableHead>
                  <TableHead>Model</TableHead>
                  <TableHead>Tokens (In/Out)</TableHead>
                  <TableHead>Cost</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Latency</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {Array.from({ length: 5 }).map((_, i) => (
                  <TableRowSkeleton key={i} />
                ))}
              </TableBody>
            </Table>
          ) : activityItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Activity className="h-10 w-10 text-muted-foreground/50 mb-3" />
              <p className="text-sm font-medium text-muted-foreground">
                No activity yet
              </p>
              <p className="text-xs text-muted-foreground/70 mt-1">
                Usage data will appear here once you start making API requests.
              </p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Timestamp</TableHead>
                    <TableHead>Provider</TableHead>
                    <TableHead>Model</TableHead>
                    <TableHead>Tokens (In/Out)</TableHead>
                    <TableHead>Cost</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Latency</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activityItems.map((item) => {
                    const totalCost =
                      parseFloat(item.providerCost) + parseFloat(item.routingFee)

                    return (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium text-muted-foreground text-xs">
                          {formatRelativeTime(item.createdAt)}
                        </TableCell>
                        <TableCell className="capitalize">{item.provider}</TableCell>
                        <TableCell>
                          <span className="inline-flex items-center rounded-md bg-muted px-2 py-1 text-xs font-medium ring-1 ring-inset ring-gray-500/10">
                            {item.model}
                          </span>
                        </TableCell>
                        <TableCell>
                          {formatNumber(item.inputTokens)} / {formatNumber(item.outputTokens)}
                        </TableCell>
                        <TableCell>{formatCostPrecise(totalCost)}</TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              item.status === "success"
                                ? "default"
                                : item.status === "error"
                                  ? "destructive"
                                  : "secondary"
                            }
                          >
                            {item.status === "rate_limited" ? "rate limited" : item.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground text-xs">
                          {item.latencyMs !== null ? `${item.latencyMs}ms` : "-"}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>

              {/* Load More */}
              {hasMore && (
                <div className="flex justify-center pt-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleLoadMore}
                    disabled={loadingMore}
                  >
                    {loadingMore && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Load More
                  </Button>
                </div>
              )}

              {/* Total count */}
              <p className="text-xs text-muted-foreground text-center pt-2">
                Showing {activityItems.length} of {activityTotal} entries
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
