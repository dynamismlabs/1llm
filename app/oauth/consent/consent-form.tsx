"use client"

import { useState } from "react"
import Image from "next/image"
import { authClient } from "@/lib/auth-client"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"
import {
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Key,
} from "lucide-react"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ProviderKeyInfo {
  id: string
  provider: string
  nickname: string
  status: string
  lastVerifiedAt: string | null
  createdAt: string
  updatedAt: string
  keyHint: string
}

interface ConsentFormProps {
  clientId: string
  clientName: string
  clientLogo: string | null
  scopes: string[]
  providerScopes: string[]
  oidcScopes: string[]
  scopeDescriptions: string[]
  keys: ProviderKeyInfo[]
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatProviderName(provider: string): string {
  const names: Record<string, string> = {
    openai: "OpenAI",
    anthropic: "Anthropic",
    google: "Google",
    groq: "Groq",
    mistral: "Mistral",
    perplexity: "Perplexity",
    together: "Together",
    cohere: "Cohere",
  }
  return names[provider] ?? provider
}

// ---------------------------------------------------------------------------
// ConsentForm
// ---------------------------------------------------------------------------

export default function ConsentForm({
  clientId,
  clientName,
  clientLogo,
  scopes,
  scopeDescriptions,
  keys,
}: ConsentFormProps) {
  const [submitting, setSubmitting] = useState(false)
  const [enabledKeys, setEnabledKeys] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {}
    for (const key of keys) {
      initial[key.id] = true
    }
    return initial
  })

  function toggleKey(keyId: string) {
    setEnabledKeys((prev) => ({
      ...prev,
      [keyId]: !prev[keyId],
    }))
  }

  const hasAnyKeyEnabled = Object.values(enabledKeys).some(Boolean)

  async function handleSubmit(approved: boolean) {
    setSubmitting(true)

    try {
      if (approved) {
        // Save key selections via our API
        const selectedKeyIds = Object.entries(enabledKeys)
          .filter(([, enabled]) => enabled)
          .map(([keyId]) => keyId)

        if (selectedKeyIds.length > 0) {
          await fetch("/api/apps/consent-keys", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              clientId,
              keyIds: selectedKeyIds,
            }),
          })
        }
      }

      // Call the plugin consent API
      const result = await authClient.oauth2.consent({
        accept: approved,
        scope: scopes.join(" "),
      })

      if (result.data?.redirect) {
        window.location.href = result.data.uri
      }
    } catch {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-8">
      <div className="w-full max-w-md space-y-6">
        {/* Branding */}
        <div className="flex justify-center">
          <div className="flex items-center gap-2 font-bold text-xl">
            <Image src="/logo.png" alt="1LLM" width={24} height={24} />
            <span>1LLM</span>
          </div>
        </div>

        <Card>
          <CardHeader className="text-center">
            {/* App avatar */}
            <div className="flex justify-center mb-2">
              <Avatar className="h-16 w-16">
                {clientLogo ? (
                  <AvatarImage src={clientLogo} alt={clientName} />
                ) : null}
                <AvatarFallback className="text-xl font-semibold bg-muted">
                  {clientName?.charAt(0)?.toUpperCase() ?? "?"}
                </AvatarFallback>
              </Avatar>
            </div>

            <CardTitle className="text-xl font-semibold">
              {clientName || "An application"}
            </CardTitle>
            <CardDescription>
              wants to access your account
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            {/* Requested permissions */}
            <div className="space-y-3">
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                Requested Permissions
              </h3>
              <div className="space-y-2">
                {scopeDescriptions.map((desc, i) => (
                  <div
                    key={scopes[i]}
                    className="flex items-center gap-3 rounded-lg border border-border/50 bg-muted/30 px-3 py-2.5"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                    <span className="text-sm">{desc}</span>
                  </div>
                ))}
              </div>
            </div>

            <Separator />

            {/* Key selection */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Key className="h-4 w-4 text-muted-foreground" />
                <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                  Your Keys
                </h3>
              </div>

              {keys.length === 0 ? (
                <div className="rounded-lg border border-border/50 bg-muted/30 px-3 py-4 text-center">
                  <p className="text-sm text-muted-foreground">
                    You have no provider keys configured.
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Add keys in your dashboard to grant access.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {keys.map((key) => (
                    <div
                      key={key.id}
                      className="flex items-center justify-between rounded-lg border border-border/50 bg-muted/30 px-3 py-2.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold">
                          {formatProviderName(key.provider)[0]}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">
                            {key.nickname}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-xs text-muted-foreground">
                              {formatProviderName(key.provider)}
                            </span>
                            <Badge
                              variant={
                                key.status === "verified"
                                  ? "default"
                                  : key.status === "pending"
                                    ? "secondary"
                                    : "destructive"
                              }
                              className={
                                key.status === "verified"
                                  ? "bg-green-500/15 text-green-500 text-[10px] px-1.5 py-0"
                                  : "text-[10px] px-1.5 py-0"
                              }
                            >
                              {key.status === "verified" ? (
                                <span className="flex items-center gap-0.5">
                                  <CheckCircle2 className="h-2.5 w-2.5" />
                                  Verified
                                </span>
                              ) : key.status === "pending" ? (
                                <span className="flex items-center gap-0.5">
                                  <AlertCircle className="h-2.5 w-2.5" />
                                  Pending
                                </span>
                              ) : (
                                <span className="flex items-center gap-0.5">
                                  <AlertCircle className="h-2.5 w-2.5" />
                                  Invalid
                                </span>
                              )}
                            </Badge>
                          </div>
                        </div>
                      </div>
                      <Switch
                        checked={enabledKeys[key.id] ?? false}
                        onCheckedChange={() => toggleKey(key.id)}
                        disabled={submitting}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Separator />

            {/* Warning */}
            <div className="flex gap-3 rounded-lg border border-yellow-500/20 bg-yellow-500/5 px-3 py-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 text-yellow-500 mt-0.5" />
              <p className="text-xs text-yellow-600">
                This will allow <span className="font-semibold">{clientName || "this application"}</span> to
                make API calls using your selected keys.
              </p>
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-1">
              <Button
                variant="outline"
                className="flex-1"
                disabled={submitting}
                onClick={() => handleSubmit(false)}
              >
                Deny
              </Button>
              <Button
                className="flex-1"
                disabled={submitting || (!hasAnyKeyEnabled && keys.length > 0)}
                onClick={() => handleSubmit(true)}
              >
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  "Approve"
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          You can revoke access at any time from your 1LLM dashboard.
        </p>
      </div>
    </div>
  )
}
