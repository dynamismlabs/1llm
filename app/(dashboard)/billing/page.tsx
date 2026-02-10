"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { CreditCard, Download } from "lucide-react"

const usageData = [
    { name: 'Feb 1', openai: 4000, anthropic: 2400, mistral: 2400 },
    { name: 'Feb 2', openai: 3000, anthropic: 1398, mistral: 2210 },
    { name: 'Feb 3', openai: 2000, anthropic: 9800, mistral: 2290 },
    { name: 'Feb 4', openai: 2780, anthropic: 3908, mistral: 2000 },
    { name: 'Feb 5', openai: 1890, anthropic: 4800, mistral: 2181 },
    { name: 'Feb 6', openai: 2390, anthropic: 3800, mistral: 2500 },
    { name: 'Feb 7', openai: 3490, anthropic: 4300, mistral: 2100 },
];

export default function BillingPage() {
    return (
        <div className="flex flex-col gap-6 p-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold tracking-tight">Usage & Billing</h1>
                <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm">
                        <Download className="mr-2 h-4 w-4" /> Export CSV
                    </Button>
                </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                <Card className="lg:col-span-2">
                    <CardHeader>
                        <CardTitle>Token Usage</CardTitle>
                        <CardDescription>Daily token consumption across all providers.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="h-[300px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={usageData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="colorOpenAI" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#8884d8" stopOpacity={0.8} />
                                            <stop offset="95%" stopColor="#8884d8" stopOpacity={0} />
                                        </linearGradient>
                                        <linearGradient id="colorAnthropic" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#82ca9d" stopOpacity={0.8} />
                                            <stop offset="95%" stopColor="#82ca9d" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <XAxis dataKey="name" fontSize={12} tickLine={false} axisLine={false} />
                                    <YAxis fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `${value / 1000}k`} />
                                    <Tooltip />
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                                    <Area type="monotone" dataKey="openai" stroke="#8884d8" fillOpacity={1} fill="url(#colorOpenAI)" />
                                    <Area type="monotone" dataKey="anthropic" stroke="#82ca9d" fillOpacity={1} fill="url(#colorAnthropic)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </CardContent>
                </Card>

                <Card className="flex flex-col">
                    <CardHeader>
                        <CardTitle>Current Bill</CardTitle>
                        <CardDescription>Estimated for this billing cycle</CardDescription>
                    </CardHeader>
                    <CardContent className="flex-1">
                        <div className="text-4xl font-bold mb-2">$124.50</div>
                        <div className="text-sm text-muted-foreground mb-6">
                            Billing cycle ends on Feb 28, 2026
                        </div>

                        <div className="space-y-4">
                            <div className="flex justify-between items-center text-sm">
                                <span>OpenAI</span>
                                <span className="font-medium">$85.20</span>
                            </div>
                            <div className="flex justify-between items-center text-sm">
                                <span>Anthropic</span>
                                <span className="font-medium">$32.10</span>
                            </div>
                            <div className="flex justify-between items-center text-sm">
                                <span>Mistral</span>
                                <span className="font-medium">$7.20</span>
                            </div>
                        </div>
                    </CardContent>
                    <div className="p-6 pt-0 mt-auto">
                        <Button className="w-full gap-2">
                            <CreditCard className="h-4 w-4" /> Manage Payment Method
                        </Button>
                    </div>
                </Card>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Detailed Breakdown</CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Provider</TableHead>
                                <TableHead>Model</TableHead>
                                <TableHead>Input Tokens</TableHead>
                                <TableHead>Output Tokens</TableHead>
                                <TableHead className="text-right">Cost</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            <TableRow>
                                <TableHead>OpenAI</TableHead>
                                <TableHead>gpt-4</TableHead>
                                <TableHead>1,200,000</TableHead>
                                <TableHead>400,000</TableHead>
                                <TableHead className="text-right">$64.00</TableHead>
                            </TableRow>
                            <TableRow>
                                <TableHead>OpenAI</TableHead>
                                <TableHead>gpt-3.5-turbo</TableHead>
                                <TableHead>5,000,000</TableHead>
                                <TableHead>2,000,000</TableHead>
                                <TableHead className="text-right">$21.20</TableHead>
                            </TableRow>
                            <TableRow>
                                <TableHead>Anthropic</TableHead>
                                <TableHead>claude-3-opus</TableHead>
                                <TableHead>800,000</TableHead>
                                <TableHead>200,000</TableHead>
                                <TableHead className="text-right">$32.10</TableHead>
                            </TableRow>
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    )
}
