"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Copy, Plus, Eye, EyeOff } from "lucide-react"

export default function DevelopersPage() {
    return (
        <div className="flex flex-col gap-6 p-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold tracking-tight">Developer Portal</h1>
                <Button>
                    <Plus className="mr-2 h-4 w-4" /> Create New App
                </Button>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
                {/* Registered Apps List */}
                <div className="space-y-6">
                    <h2 className="text-lg font-semibold">Your Apps</h2>
                    <Card>
                        <CardHeader>
                            <div className="flex items-center gap-4">
                                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                                    <span className="text-primary font-bold">M</span>
                                </div>
                                <div>
                                    <CardTitle className="text-base">My Awesome AI App</CardTitle>
                                    <CardDescription>Created on Feb 1, 2026</CardDescription>
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid gap-2">
                                <Label>Client ID</Label>
                                <div className="flex gap-2">
                                    <Input value="client_1234567890" readOnly className="font-mono bg-muted/50" />
                                    <Button variant="outline" size="icon">
                                        <Copy className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                            <div className="grid gap-2">
                                <Label>Client Secret</Label>
                                <div className="flex gap-2">
                                    <Input value="••••••••••••••••••••••••••••••" readOnly className="font-mono bg-muted/50" />
                                    <Button variant="outline" size="icon">
                                        <Eye className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Documentation / Integration Guide */}
                <div className="space-y-6">
                    <h2 className="text-lg font-semibold">Quick Start</h2>
                    <Card>
                        <CardHeader>
                            <CardTitle>Integration</CardTitle>
                            <CardDescription>Use the 1LLM SDK to connect your app.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="rounded-md bg-muted p-4 font-mono text-sm">
                                <p className="text-muted-foreground"># Install the SDK</p>
                                <p>npm install @1llm/sdk</p>
                                <br />
                                <p className="text-muted-foreground"># Initialize client</p>
                                <p>import 1LLM from '@1llm/sdk'</p>
                                <p>const client = new 1LLM(&#123;</p>
                                <p className="pl-4">clientId: 'client_123...',</p>
                                <p className="pl-4">clientSecret: process.env.LLM_SECRET</p>
                                <p>&#125;)</p>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    )
}
