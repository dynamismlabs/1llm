"use client"

import { useEffect, useState, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { CreditCard, Download, FileText, ExternalLink, Loader2 } from "lucide-react"

// =============================================================================
// Types (matching API response shapes)
// =============================================================================

interface CurrentBill {
    currentPeriodStart: string
    currentPeriodEnd: string
    freeTokensUsed: number
    freeTokensLimit: number
    amountDue: number
    currency: string
    lineItems: Array<{
        description: string
        amount: number
        quantity: number | null
    }>
}

interface PaymentMethodInfo {
    id: string
    brand: string
    last4: string
    expMonth: number
    expYear: number
}

interface InvoiceEntry {
    id: string
    number: string | null
    amountDue: number
    amountPaid: number
    currency: string
    status: string | null
    periodStart: string
    periodEnd: string
    pdfUrl: string | null
    createdAt: string
}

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

interface ActivityLogItem {
    id: string
    provider: string
    model: string
    inputTokens: number
    outputTokens: number
    totalTokens: number
    providerCost: string
    routingFee: string
    createdAt: string
}

interface ChartDataPoint {
    name: string
    [provider: string]: string | number
}

// =============================================================================
// Formatting helpers
// =============================================================================

function formatCurrency(amount: number): string {
    return `$${amount.toFixed(2)}`
}

function formatTokens(count: number): string {
    if (count >= 1_000_000) {
        return `${(count / 1_000_000).toFixed(1)}M`
    }
    if (count >= 1_000) {
        return `${(count / 1_000).toFixed(1)}K`
    }
    return count.toLocaleString()
}

function formatDate(isoDate: string): string {
    return new Date(isoDate).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
    })
}

function formatDateShort(isoDate: string): string {
    return new Date(isoDate).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
    })
}

function capitalizeProvider(provider: string): string {
    const map: Record<string, string> = {
        openai: "OpenAI",
        anthropic: "Anthropic",
        mistral: "Mistral",
        google: "Google",
        cohere: "Cohere",
    }
    return map[provider.toLowerCase()] ?? provider.charAt(0).toUpperCase() + provider.slice(1)
}

// Assign consistent colors per provider
const PROVIDER_COLORS: Record<string, string> = {
    openai: "#8884d8",
    anthropic: "#82ca9d",
    mistral: "#ffc658",
    google: "#ff7c43",
    cohere: "#a855f7",
}

function getProviderColor(provider: string): string {
    return PROVIDER_COLORS[provider.toLowerCase()] ?? "#94a3b8"
}

// =============================================================================
// Build chart data from activity log
// =============================================================================

function buildChartData(items: ActivityLogItem[]): { data: ChartDataPoint[]; providers: string[] } {
    const providerSet = new Set<string>()
    const dayMap: Record<string, Record<string, number>> = {}

    for (const item of items) {
        const day = new Date(item.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })
        const provider = item.provider.toLowerCase()
        providerSet.add(provider)

        if (!dayMap[day]) {
            dayMap[day] = {}
        }
        dayMap[day][provider] = (dayMap[day][provider] ?? 0) + item.totalTokens
    }

    const providers = Array.from(providerSet).sort()

    // Sort days chronologically
    const sortedDays = Object.keys(dayMap).sort((a, b) => {
        return new Date(a + ", 2026").getTime() - new Date(b + ", 2026").getTime()
    })

    const data: ChartDataPoint[] = sortedDays.map((day) => {
        const point: ChartDataPoint = { name: day }
        for (const p of providers) {
            point[p] = dayMap[day][p] ?? 0
        }
        return point
    })

    return { data, providers }
}

// =============================================================================
// Loading skeleton component
// =============================================================================

function LoadingCard({ className = "" }: { className?: string }) {
    return (
        <Card className={className}>
            <CardContent className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </CardContent>
        </Card>
    )
}

// =============================================================================
// Main component
// =============================================================================

export default function BillingPage() {
    const [bill, setBill] = useState<CurrentBill | null>(null)
    const [billLoading, setBillLoading] = useState(true)
    const [billError, setBillError] = useState<string | null>(null)

    const [paymentMethod, setPaymentMethod] = useState<PaymentMethodInfo | null>(null)
    const [paymentLoading, setPaymentLoading] = useState(true)

    const [invoices, setInvoices] = useState<InvoiceEntry[]>([])
    const [invoicesLoading, setInvoicesLoading] = useState(true)

    const [usageSummary, setUsageSummary] = useState<UsageSummary | null>(null)
    const [usageLoading, setUsageLoading] = useState(true)

    const [chartData, setChartData] = useState<ChartDataPoint[]>([])
    const [chartProviders, setChartProviders] = useState<string[]>([])
    const [chartLoading, setChartLoading] = useState(true)

    const [exporting, setExporting] = useState(false)

    // Fetch current bill
    useEffect(() => {
        async function fetchBill() {
            try {
                const res = await fetch("/api/billing")
                if (!res.ok) throw new Error("Failed to load billing data")
                const data = await res.json()
                setBill(data)
            } catch (err) {
                setBillError(err instanceof Error ? err.message : "Failed to load billing data")
            } finally {
                setBillLoading(false)
            }
        }
        fetchBill()
    }, [])

    // Fetch payment method
    useEffect(() => {
        async function fetchPayment() {
            try {
                const res = await fetch("/api/billing/payment-method")
                if (!res.ok) throw new Error("Failed to load payment method")
                const data = await res.json()
                setPaymentMethod(data.paymentMethod ?? null)
            } catch {
                // Payment method not available (Stripe not configured, etc.)
                setPaymentMethod(null)
            } finally {
                setPaymentLoading(false)
            }
        }
        fetchPayment()
    }, [])

    // Fetch invoices
    useEffect(() => {
        async function fetchInvoices() {
            try {
                const res = await fetch("/api/billing/invoices?limit=12")
                if (!res.ok) throw new Error("Failed to load invoices")
                const data = await res.json()
                setInvoices(data.invoices ?? [])
            } catch {
                setInvoices([])
            } finally {
                setInvoicesLoading(false)
            }
        }
        fetchInvoices()
    }, [])

    // Fetch usage summary
    useEffect(() => {
        async function fetchUsage() {
            try {
                const res = await fetch("/api/usage")
                if (!res.ok) throw new Error("Failed to load usage data")
                const data = await res.json()
                setUsageSummary(data.summary ?? null)
            } catch {
                setUsageSummary(null)
            } finally {
                setUsageLoading(false)
            }
        }
        fetchUsage()
    }, [])

    // Fetch activity log for chart data (last 30 days, up to 500 items)
    useEffect(() => {
        async function fetchChartData() {
            try {
                const now = new Date()
                const thirtyDaysAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30)
                const params = new URLSearchParams({
                    startDate: thirtyDaysAgo.toISOString(),
                    endDate: now.toISOString(),
                    perPage: "500",
                })
                const res = await fetch(`/api/usage/activity?${params}`)
                if (!res.ok) throw new Error("Failed to load chart data")
                const data = await res.json()
                const { data: cd, providers } = buildChartData(data.items ?? [])
                setChartData(cd)
                setChartProviders(providers)
            } catch {
                setChartData([])
                setChartProviders([])
            } finally {
                setChartLoading(false)
            }
        }
        fetchChartData()
    }, [])

    // Export CSV handler
    const handleExportCsv = useCallback(async () => {
        setExporting(true)
        try {
            const now = new Date()
            const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
            const params = new URLSearchParams({
                startDate: monthStart.toISOString(),
                endDate: now.toISOString(),
            })
            window.open(`/api/usage/export?${params}`, "_blank")
        } finally {
            // Small delay so the button doesn't flash
            setTimeout(() => setExporting(false), 1000)
        }
    }, [])

    // Free tier progress
    const freeTokensUsed = bill?.freeTokensUsed ?? 0
    const freeTokensLimit = bill?.freeTokensLimit ?? 10_000_000
    const freeTokensPercent = Math.min((freeTokensUsed / freeTokensLimit) * 100, 100)

    return (
        <div className="flex flex-col gap-6 p-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold tracking-tight">Usage & Billing</h1>
                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={handleExportCsv}
                        disabled={exporting}
                    >
                        {exporting ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                            <Download className="mr-2 h-4 w-4" />
                        )}
                        Export CSV
                    </Button>
                </div>
            </div>

            {/* Free Tier Status */}
            {!billLoading && bill && (
                <Card>
                    <CardContent className="pt-6">
                        <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-medium">Free Tier Usage</span>
                                <Badge variant={freeTokensPercent >= 100 ? "destructive" : "secondary"}>
                                    {freeTokensPercent >= 100 ? "Limit Reached" : "Active"}
                                </Badge>
                            </div>
                            <span className="text-sm text-muted-foreground">
                                {formatTokens(freeTokensUsed)} of {formatTokens(freeTokensLimit)} tokens
                            </span>
                        </div>
                        <div className="w-full bg-secondary rounded-full h-2.5">
                            <div
                                className={`h-2.5 rounded-full transition-all ${
                                    freeTokensPercent >= 90
                                        ? "bg-destructive"
                                        : freeTokensPercent >= 70
                                        ? "bg-yellow-500"
                                        : "bg-primary"
                                }`}
                                style={{ width: `${freeTokensPercent}%` }}
                            />
                        </div>
                        <p className="text-xs text-muted-foreground mt-2">
                            {bill.currentPeriodStart && bill.currentPeriodEnd && (
                                <>Billing period: {formatDate(bill.currentPeriodStart)} &ndash; {formatDate(bill.currentPeriodEnd)}</>
                            )}
                        </p>
                    </CardContent>
                </Card>
            )}

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {/* Usage Chart */}
                {chartLoading ? (
                    <LoadingCard className="lg:col-span-2" />
                ) : (
                    <Card className="lg:col-span-2">
                        <CardHeader>
                            <CardTitle>Token Usage</CardTitle>
                            <CardDescription>Daily token consumption across all providers (last 30 days).</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {chartData.length === 0 ? (
                                <div className="h-[300px] w-full flex items-center justify-center text-muted-foreground text-sm">
                                    No usage data yet. Make some API requests to see your usage here.
                                </div>
                            ) : (
                                <div className="h-[300px] w-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <AreaChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                                            <defs>
                                                {chartProviders.map((provider) => (
                                                    <linearGradient key={provider} id={`color-${provider}`} x1="0" y1="0" x2="0" y2="1">
                                                        <stop offset="5%" stopColor={getProviderColor(provider)} stopOpacity={0.8} />
                                                        <stop offset="95%" stopColor={getProviderColor(provider)} stopOpacity={0} />
                                                    </linearGradient>
                                                ))}
                                            </defs>
                                            <XAxis dataKey="name" fontSize={12} tickLine={false} axisLine={false} />
                                            <YAxis
                                                fontSize={12}
                                                tickLine={false}
                                                axisLine={false}
                                                tickFormatter={(value) => {
                                                    if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
                                                    if (value >= 1_000) return `${(value / 1_000).toFixed(0)}K`
                                                    return String(value)
                                                }}
                                            />
                                            <Tooltip
                                                formatter={(value: number | undefined, name: string | undefined) => [
                                                    formatTokens(value ?? 0),
                                                    capitalizeProvider(name ?? ""),
                                                ]}
                                            />
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                                            {chartProviders.map((provider) => (
                                                <Area
                                                    key={provider}
                                                    type="monotone"
                                                    dataKey={provider}
                                                    stroke={getProviderColor(provider)}
                                                    fillOpacity={1}
                                                    fill={`url(#color-${provider})`}
                                                />
                                            ))}
                                        </AreaChart>
                                    </ResponsiveContainer>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                )}

                {/* Current Bill Card */}
                {billLoading ? (
                    <LoadingCard className="flex flex-col" />
                ) : billError ? (
                    <Card className="flex flex-col">
                        <CardHeader>
                            <CardTitle>Current Bill</CardTitle>
                            <CardDescription>Unable to load billing data</CardDescription>
                        </CardHeader>
                        <CardContent className="flex-1">
                            <p className="text-sm text-muted-foreground">{billError}</p>
                        </CardContent>
                    </Card>
                ) : bill ? (
                    <Card className="flex flex-col">
                        <CardHeader>
                            <CardTitle>Current Bill</CardTitle>
                            <CardDescription>
                                {bill.currentPeriodEnd
                                    ? `Billing cycle ends on ${formatDate(bill.currentPeriodEnd)}`
                                    : "Estimated for this billing cycle"}
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex-1">
                            <div className="text-4xl font-bold mb-2">
                                {formatCurrency(bill.amountDue)}
                            </div>
                            <div className="text-sm text-muted-foreground mb-6">
                                {formatDate(bill.currentPeriodStart)} &ndash; {formatDate(bill.currentPeriodEnd)}
                            </div>

                            {/* Provider breakdown from usage summary */}
                            <div className="space-y-4">
                                {usageLoading ? (
                                    <div className="flex justify-center py-4">
                                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                                    </div>
                                ) : usageSummary && usageSummary.providerBreakdown.length > 0 ? (
                                    usageSummary.providerBreakdown.map((item) => (
                                        <div key={item.provider} className="flex justify-between items-center text-sm">
                                            <span>{capitalizeProvider(item.provider)}</span>
                                            <span className="font-medium">{formatCurrency(item.cost)}</span>
                                        </div>
                                    ))
                                ) : bill.lineItems.length > 0 ? (
                                    bill.lineItems.map((item, idx) => (
                                        <div key={idx} className="flex justify-between items-center text-sm">
                                            <span>{item.description}</span>
                                            <span className="font-medium">{formatCurrency(item.amount)}</span>
                                        </div>
                                    ))
                                ) : (
                                    <p className="text-sm text-muted-foreground">No charges yet this period.</p>
                                )}
                            </div>
                        </CardContent>
                        <div className="p-6 pt-0 mt-auto">
                            {paymentLoading ? (
                                <div className="flex justify-center py-2">
                                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                                </div>
                            ) : paymentMethod ? (
                                <div className="flex items-center gap-3 rounded-lg border p-3 mb-3">
                                    <CreditCard className="h-5 w-5 text-muted-foreground" />
                                    <div className="flex-1">
                                        <p className="text-sm font-medium">
                                            {paymentMethod.brand.charAt(0).toUpperCase() + paymentMethod.brand.slice(1)} ending in {paymentMethod.last4}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            Expires {String(paymentMethod.expMonth).padStart(2, "0")}/{paymentMethod.expYear}
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex items-center gap-3 rounded-lg border border-dashed p-3 mb-3">
                                    <CreditCard className="h-5 w-5 text-muted-foreground" />
                                    <p className="text-sm text-muted-foreground">No payment method on file</p>
                                </div>
                            )}
                            <Button className="w-full gap-2" variant="outline">
                                <CreditCard className="h-4 w-4" /> Manage Payment Method
                            </Button>
                        </div>
                    </Card>
                ) : null}
            </div>

            {/* Detailed Breakdown */}
            {usageLoading ? (
                <LoadingCard />
            ) : (
                <Card>
                    <CardHeader>
                        <CardTitle>Detailed Breakdown</CardTitle>
                    </CardHeader>
                    <CardContent>
                        {usageSummary && usageSummary.providerBreakdown.length > 0 ? (
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Provider</TableHead>
                                        <TableHead>Requests</TableHead>
                                        <TableHead>Total Tokens</TableHead>
                                        <TableHead className="text-right">Cost</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {usageSummary.providerBreakdown.map((item) => (
                                        <TableRow key={item.provider}>
                                            <TableCell className="font-medium">{capitalizeProvider(item.provider)}</TableCell>
                                            <TableCell>{item.requests.toLocaleString()}</TableCell>
                                            <TableCell>{formatTokens(item.tokens)}</TableCell>
                                            <TableCell className="text-right">{formatCurrency(item.cost)}</TableCell>
                                        </TableRow>
                                    ))}
                                    <TableRow className="font-medium border-t-2">
                                        <TableCell>Total</TableCell>
                                        <TableCell>{usageSummary.totalRequests.toLocaleString()}</TableCell>
                                        <TableCell>{formatTokens(usageSummary.totalTokens)}</TableCell>
                                        <TableCell className="text-right">{formatCurrency(usageSummary.totalCost)}</TableCell>
                                    </TableRow>
                                </TableBody>
                            </Table>
                        ) : (
                            <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                                <FileText className="h-8 w-8 mb-2" />
                                <p className="text-sm">No usage data for the current period.</p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* Invoice History */}
            {invoicesLoading ? (
                <LoadingCard />
            ) : (
                <Card>
                    <CardHeader>
                        <CardTitle>Invoice History</CardTitle>
                        <CardDescription>Past invoices and payment records.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {invoices.length > 0 ? (
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Invoice</TableHead>
                                        <TableHead>Period</TableHead>
                                        <TableHead>Amount</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="text-right">PDF</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {invoices.map((invoice) => (
                                        <TableRow key={invoice.id}>
                                            <TableCell className="font-medium">
                                                {invoice.number ?? invoice.id.slice(0, 12)}
                                            </TableCell>
                                            <TableCell>
                                                {formatDateShort(invoice.periodStart)} &ndash; {formatDateShort(invoice.periodEnd)}
                                            </TableCell>
                                            <TableCell>{formatCurrency(invoice.amountDue)}</TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant={
                                                        invoice.status === "paid"
                                                            ? "default"
                                                            : invoice.status === "open"
                                                            ? "outline"
                                                            : invoice.status === "uncollectible" || invoice.status === "void"
                                                            ? "destructive"
                                                            : "secondary"
                                                    }
                                                >
                                                    {invoice.status
                                                        ? invoice.status.charAt(0).toUpperCase() + invoice.status.slice(1)
                                                        : "Unknown"}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-right">
                                                {invoice.pdfUrl ? (
                                                    <a
                                                        href={invoice.pdfUrl}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center justify-center h-8 w-8 rounded-4xl hover:bg-muted transition-colors"
                                                    >
                                                        <ExternalLink className="h-4 w-4" />
                                                    </a>
                                                ) : (
                                                    <span className="text-xs text-muted-foreground">--</span>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        ) : (
                            <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                                <FileText className="h-8 w-8 mb-2" />
                                <p className="text-sm">No invoices yet. Your first invoice will appear at the end of your billing cycle.</p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}
        </div>
    )
}
