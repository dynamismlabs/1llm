"use client"

import { useParams } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { Input } from "@/components/ui/input"
import { ChevronLeft, Trash2, ExternalLink, Shield } from "lucide-react"
import { Badge } from "@/components/ui/badge"

export default function AppDetailPage() {
    const params = useParams()
    const id = params.id

    // Dummy data fetch based on ID
    const app = {
        id: id,
        name: "Cursor IDE",
        description: "AI-powered code editor that helps you build software faster.",
        developer: "Cursor",
        website: "https://cursor.com",
        logo: "/placeholder.png",
        connectedAt: "2026-02-01",
        tokensUsed: "125,430",
        permissions: [
            { id: 1, keyNickname: "OpenAI Prod", provider: "OpenAI", enabled: true },
            { id: 2, keyNickname: "Anthropic Dev", provider: "Anthropic", enabled: true },
            { id: 3, keyNickname: "Mistral Test", provider: "Mistral", enabled: false },
        ]
    }

    return (
        <div className="flex flex-col gap-6 p-6 max-w-4xl mx-auto">
            <div className="flex items-center gap-4">
                <Button variant="ghost" size="icon" asChild>
                    <Link href="/apps">
                        <ChevronLeft className="h-4 w-4" />
                    </Link>
                </Button>
                <div className="flex items-center gap-3">
                    <Avatar className="h-12 w-12 rounded-lg border">
                        <AvatarImage src={app.logo} alt={app.name} />
                        <AvatarFallback>{app.name.substring(0, 2)}</AvatarFallback>
                    </Avatar>
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">{app.name}</h1>
                        <p className="text-muted-foreground text-sm flex items-center gap-2">
                            by {app.developer} • <Link href={app.website} className="hover:underline flex items-center gap-1">Visit Site <ExternalLink className="h-3 w-3" /></Link>
                        </p>
                    </div>
                </div>
                <div className="ml-auto">
                    <Button variant="destructive" size="sm" className="gap-2">
                        <Trash2 className="h-4 w-4" /> Revoke Access
                    </Button>
                </div>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
                <div className="md:col-span-2 space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>Key Permissions</CardTitle>
                            <CardDescription>Control which API keys this application can access.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {app.permissions.map(perm => (
                                <div key={perm.id} className="flex items-center justify-between rounded-lg border p-3">
                                    <div className="space-y-0.5">
                                        <div className="font-medium flex items-center gap-2">
                                            {perm.keyNickname}
                                            <Badge variant="outline" className="text-[10px] h-5">{perm.provider}</Badge>
                                        </div>
                                        <p className="text-xs text-muted-foreground">Allows generation via {perm.provider}</p>
                                    </div>
                                    <Switch checked={perm.enabled} />
                                </div>
                            ))}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Usage Analytics</CardTitle>
                            <CardDescription>Token usage over the last 30 days.</CardDescription>
                        </CardHeader>
                        <CardContent className="h-[200px] flex items-center justify-center border-t bg-muted/20">
                            <p className="text-muted-foreground text-sm">Usage Chart Placeholder</p>
                        </CardContent>
                    </Card>
                </div>

                <div className="space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>Settings</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="space-y-2">
                                <Label>Rate Limit Override</Label>
                                <div className="flex items-center gap-2">
                                    <Input placeholder="1000" type="number" />
                                    <span className="text-xs text-muted-foreground whitespace-nowrap">req / min</span>
                                </div>
                                <p className="text-[10px] text-muted-foreground">Leave empty to use global default.</p>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-sm">Metadata</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2 text-sm">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Connected</span>
                                <span>{app.connectedAt}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Total Usage</span>
                                <span>{app.tokensUsed} tokens</span>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    )
}
