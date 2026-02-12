"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ChevronLeft, Trash2, Loader2, Shield, Star } from "lucide-react";

interface KeyPermission {
  providerKeyId: string;
  provider: string;
  keyNickname: string;
  keyStatus: string;
  enabled: boolean;
  isDefault: boolean;
  permissionId: string | null;
}

interface ProviderUsage {
  provider: string;
  totalTokens: number;
  totalCost: string;
}

interface AppDetail {
  id: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  connectedAt: string;
  scopes: string[];
  status: "active" | "revoked";
  permissions: KeyPermission[];
  usage: {
    totalTokens: number;
    totalCost: string;
    requestCount: number;
    byProvider: ProviderUsage[];
  };
}

function formatTokens(tokens: number): string {
  if (tokens >= 1_000_000) {
    return `${(tokens / 1_000_000).toFixed(1)}M`;
  }
  if (tokens >= 1_000) {
    return `${(tokens / 1_000).toFixed(1)}k`;
  }
  return tokens.toLocaleString();
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function capitalizeProvider(provider: string): string {
  const map: Record<string, string> = {
    openai: "OpenAI",
    anthropic: "Anthropic",
    google: "Google",
    groq: "Groq",
    mistral: "Mistral",
    perplexity: "Perplexity",
    together: "Together",
    cohere: "Cohere",
  };
  return map[provider.toLowerCase()] ?? provider;
}

export default function AppDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [app, setApp] = useState<AppDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [revoking, setRevoking] = useState(false);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [settingDefault, setSettingDefault] = useState<string | null>(null);

  const fetchApp = useCallback(async () => {
    try {
      const res = await fetch(`/api/apps/${id}`);
      if (res.ok) {
        const data = await res.json();
        setApp(data);
      } else if (res.status === 404) {
        router.push("/apps");
      }
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useEffect(() => {
    fetchApp();
  }, [fetchApp]);

  async function handleRevoke() {
    setRevoking(true);
    try {
      const res = await fetch(`/api/apps/${id}`, { method: "DELETE" });
      if (res.ok) {
        router.push("/apps");
      }
    } finally {
      setRevoking(false);
    }
  }

  async function handleTogglePermission(
    providerKeyId: string,
    enabled: boolean
  ) {
    setTogglingKey(providerKeyId);
    try {
      const res = await fetch(`/api/apps/${id}/permissions`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providerKeyId, enabled }),
      });

      if (res.ok) {
        setApp((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            permissions: prev.permissions.map((p) =>
              p.providerKeyId === providerKeyId
                ? { ...p, enabled, isDefault: enabled ? p.isDefault : false }
                : p
            ),
          };
        });
      }
    } finally {
      setTogglingKey(null);
    }
  }

  async function handleSetDefault(providerKeyId: string) {
    setSettingDefault(providerKeyId);
    try {
      const res = await fetch(`/api/apps/${id}/permissions`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providerKeyId, enabled: true, isDefault: true }),
      });

      if (res.ok) {
        setApp((prev) => {
          if (!prev) return prev;
          // Find the provider of the target key
          const targetPerm = prev.permissions.find(
            (p) => p.providerKeyId === providerKeyId
          );
          if (!targetPerm) return prev;

          return {
            ...prev,
            permissions: prev.permissions.map((p) => {
              if (p.providerKeyId === providerKeyId) {
                return { ...p, isDefault: true };
              }
              // Clear isDefault for same-provider keys
              if (p.provider === targetPerm.provider) {
                return { ...p, isDefault: false };
              }
              return p;
            }),
          };
        });
      }
    } finally {
      setSettingDefault(null);
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-6 p-6 max-w-4xl mx-auto">
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  }

  if (!app) {
    return (
      <div className="flex flex-col gap-6 p-6 max-w-4xl mx-auto">
        <p className="text-muted-foreground">App not found.</p>
        <Button variant="ghost" render={<Link href="/apps" />}>
          Back to apps
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 p-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" render={<Link href="/apps" />}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="flex items-center gap-3">
          <Avatar className="h-12 w-12 rounded-lg border">
            <AvatarImage src={app.logoUrl ?? undefined} alt={app.name} />
            <AvatarFallback>{app.name.substring(0, 2)}</AvatarFallback>
          </Avatar>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{app.name}</h1>
            {app.description && (
              <p className="text-muted-foreground text-sm">{app.description}</p>
            )}
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Badge variant={app.status === "active" ? "default" : "secondary"}>
            {app.status}
          </Badge>
          <Button
            variant="destructive"
            size="sm"
            className="gap-2"
            disabled={revoking}
            onClick={handleRevoke}
          >
            {revoking ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
            Revoke Access
          </Button>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Main content */}
        <div className="md:col-span-2 space-y-6">
          {/* Key Permissions */}
          <Card>
            <CardHeader>
              <CardTitle>Key Permissions</CardTitle>
              <CardDescription>
                Control which API keys this application can access.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {app.permissions.length === 0 ? (
                <div className="flex flex-col items-center py-6 text-center">
                  <Shield className="h-8 w-8 text-muted-foreground/50 mb-2" />
                  <p className="text-sm text-muted-foreground">
                    No provider keys configured. Add keys in the Keys page to
                    manage permissions.
                  </p>
                </div>
              ) : (
                app.permissions.map((perm) => {
                  // Count enabled keys for the same provider
                  const sameProviderEnabled = app.permissions.filter(
                    (p) => p.provider === perm.provider && p.enabled
                  ).length;
                  const showDefaultOption =
                    perm.enabled && sameProviderEnabled >= 2;

                  return (
                    <div
                      key={perm.providerKeyId}
                      className="flex items-center justify-between rounded-lg border p-3"
                    >
                      <div className="space-y-0.5">
                        <div className="font-medium flex items-center gap-2">
                          {perm.keyNickname}
                          <Badge
                            variant="outline"
                            className="text-[10px] h-5"
                          >
                            {capitalizeProvider(perm.provider)}
                          </Badge>
                          {perm.isDefault && (
                            <Badge className="text-[10px] h-5 bg-yellow-500 hover:bg-yellow-600">
                              <Star className="h-3 w-3 mr-0.5" /> Default
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Allows generation via{" "}
                          {capitalizeProvider(perm.provider)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {showDefaultOption && !perm.isDefault && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-xs h-7"
                            disabled={settingDefault === perm.providerKeyId}
                            onClick={() =>
                              handleSetDefault(perm.providerKeyId)
                            }
                          >
                            {settingDefault === perm.providerKeyId ? (
                              <Loader2 className="h-3 w-3 animate-spin mr-1" />
                            ) : (
                              <Star className="h-3 w-3 mr-1" />
                            )}
                            Set as default
                          </Button>
                        )}
                        <Switch
                          checked={perm.enabled}
                          disabled={togglingKey === perm.providerKeyId}
                          onCheckedChange={(checked) =>
                            handleTogglePermission(
                              perm.providerKeyId,
                              checked
                            )
                          }
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Usage by Provider */}
          <Card>
            <CardHeader>
              <CardTitle>Usage by Provider</CardTitle>
              <CardDescription>
                Token usage breakdown by provider.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {app.usage.byProvider.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  No usage recorded yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {app.usage.byProvider.map((providerUsage) => (
                    <div
                      key={providerUsage.provider}
                      className="flex items-center justify-between rounded-lg border p-3"
                    >
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="text-xs">
                          {capitalizeProvider(providerUsage.provider)}
                        </Badge>
                      </div>
                      <div className="text-sm text-right">
                        <span className="font-medium">
                          {formatTokens(providerUsage.totalTokens)} tokens
                        </span>
                        <span className="text-muted-foreground ml-2">
                          ${parseFloat(providerUsage.totalCost).toFixed(4)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Metadata</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Connected</span>
                <span>{formatDate(app.connectedAt)}</span>
              </div>
              <Separator />
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total Usage</span>
                <span>{formatTokens(app.usage.totalTokens)} tokens</span>
              </div>
              <Separator />
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total Cost</span>
                <span>${parseFloat(app.usage.totalCost).toFixed(4)}</span>
              </div>
              <Separator />
              <div className="flex justify-between">
                <span className="text-muted-foreground">Requests</span>
                <span>{app.usage.requestCount.toLocaleString()}</span>
              </div>
            </CardContent>
          </Card>

          {app.scopes.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Scopes</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-1">
                  {app.scopes.map((scope) => (
                    <Badge
                      key={scope}
                      variant="outline"
                      className="text-xs font-normal"
                    >
                      {scope}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
