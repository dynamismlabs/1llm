"use client"

import { useEffect, useState, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Copy,
  Plus,
  MoreHorizontal,
  Edit,
  Trash2,
  Loader2,
  AlertTriangle,
  Check,
  Users,
  Zap,
} from "lucide-react"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface AppInfo {
  id: string
  name: string
  description: string | null
  logoUrl: string | null
  redirectUris: string[]
  clientType: string
  isActive: boolean
  createdAt: string
  updatedAt: string
  connectedUsers: number
  totalTokens: number
}

interface NewAppResponse extends AppInfo {
  clientSecret: string
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`
  return String(n)
}

// ---------------------------------------------------------------------------
// Page Component
// ---------------------------------------------------------------------------

export default function DevelopersPage() {
  const [apps, setApps] = useState<AppInfo[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Sheet state (create / edit)
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [editingApp, setEditingApp] = useState<AppInfo | null>(null)
  const [formName, setFormName] = useState("")
  const [formDescription, setFormDescription] = useState("")
  const [formRedirectUris, setFormRedirectUris] = useState("")
  const [formLogoUrl, setFormLogoUrl] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  // Secret reveal state (shown once after creation)
  const [revealedSecret, setRevealedSecret] = useState<{
    appName: string
    clientId: string
    clientSecret: string
  } | null>(null)
  const [copiedField, setCopiedField] = useState<string | null>(null)

  // Per-app action loading
  const [actionLoading, setActionLoading] = useState<Record<string, string>>({})

  // ---------------------------------------------------------------------------
  // Fetch apps
  // ---------------------------------------------------------------------------

  const fetchApps = useCallback(async () => {
    try {
      setError(null)
      const res = await fetch("/api/developers/apps")
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? "Failed to fetch apps")
      }
      const data: AppInfo[] = await res.json()
      setApps(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch apps")
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchApps()
  }, [fetchApps])

  // ---------------------------------------------------------------------------
  // Copy to clipboard
  // ---------------------------------------------------------------------------

  async function copyToClipboard(text: string, field: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedField(field)
      setTimeout(() => setCopiedField(null), 2000)
    } catch {
      // Fallback: do nothing
    }
  }

  // ---------------------------------------------------------------------------
  // Open sheet for creating
  // ---------------------------------------------------------------------------

  function openCreateSheet() {
    setEditingApp(null)
    setFormName("")
    setFormDescription("")
    setFormRedirectUris("")
    setFormLogoUrl("")
    setFormError(null)
    setIsSheetOpen(true)
  }

  // ---------------------------------------------------------------------------
  // Open sheet for editing
  // ---------------------------------------------------------------------------

  function openEditSheet(app: AppInfo) {
    setEditingApp(app)
    setFormName(app.name)
    setFormDescription(app.description ?? "")
    setFormRedirectUris(app.redirectUris.join(", "))
    setFormLogoUrl(app.logoUrl ?? "")
    setFormError(null)
    setIsSheetOpen(true)
  }

  // ---------------------------------------------------------------------------
  // Save (create or update)
  // ---------------------------------------------------------------------------

  async function handleSave() {
    setFormError(null)
    setIsSaving(true)

    try {
      // Parse redirect URIs from comma-separated input
      const uris = formRedirectUris
        .split(",")
        .map((u) => u.trim())
        .filter((u) => u.length > 0)

      if (editingApp) {
        // PATCH — update existing app
        const body: Record<string, unknown> = {}
        if (formName.trim() && formName.trim() !== editingApp.name) {
          body.name = formName.trim()
        }
        if (formDescription !== (editingApp.description ?? "")) {
          body.description = formDescription.trim()
        }
        const existingUris = editingApp.redirectUris.join(", ")
        if (formRedirectUris.trim() !== existingUris) {
          body.redirectUris = uris
        }
        if (formLogoUrl !== (editingApp.logoUrl ?? "")) {
          body.logoUrl = formLogoUrl.trim() || null
        }

        if (Object.keys(body).length === 0) {
          setIsSheetOpen(false)
          return
        }

        const res = await fetch(`/api/developers/apps/${editingApp.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })

        if (!res.ok) {
          const data = await res.json().catch(() => ({}))
          throw new Error(data.error ?? "Failed to update app")
        }
      } else {
        // POST — create new app
        if (!formName.trim()) {
          setFormError("Name is required")
          setIsSaving(false)
          return
        }
        if (uris.length === 0) {
          setFormError("At least one redirect URI is required")
          setIsSaving(false)
          return
        }

        const res = await fetch("/api/developers/apps", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formName.trim(),
            description: formDescription.trim() || undefined,
            redirectUris: uris,
            logoUrl: formLogoUrl.trim() || undefined,
          }),
        })

        if (!res.ok) {
          const data = await res.json().catch(() => ({}))
          throw new Error(data.error ?? "Failed to create app")
        }

        const newApp: NewAppResponse = await res.json()

        // Show the secret once
        setRevealedSecret({
          appName: newApp.name,
          clientId: newApp.id,
          clientSecret: newApp.clientSecret,
        })
      }

      setIsSheetOpen(false)
      setFormName("")
      setFormDescription("")
      setFormRedirectUris("")
      setFormLogoUrl("")
      await fetchApps()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setIsSaving(false)
    }
  }

  // ---------------------------------------------------------------------------
  // Delete app
  // ---------------------------------------------------------------------------

  async function handleDelete(appId: string) {
    setActionLoading((prev) => ({ ...prev, [appId]: "delete" }))
    try {
      const res = await fetch(`/api/developers/apps/${appId}`, {
        method: "DELETE",
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? "Failed to delete app")
      }
      await fetchApps()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete app")
    } finally {
      setActionLoading((prev) => {
        const next = { ...prev }
        delete next[appId]
        return next
      })
    }
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="flex flex-col gap-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Developer Portal</h1>
        <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
          <SheetTrigger asChild>
            <Button className="gap-2" onClick={openCreateSheet}>
              <Plus className="h-4 w-4" /> Create New App
            </Button>
          </SheetTrigger>
          <SheetContent className="w-[400px] sm:w-[540px]">
            <SheetHeader>
              <SheetTitle>
                {editingApp ? "Edit App" : "Register New App"}
              </SheetTitle>
              <SheetDescription>
                {editingApp
                  ? "Update your app's details."
                  : "Register a new OAuth application to integrate with 1LLM."}
              </SheetDescription>
            </SheetHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="app-name">App Name *</Label>
                <Input
                  id="app-name"
                  placeholder="My AI App"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="app-description">Description</Label>
                <Textarea
                  id="app-description"
                  placeholder="A brief description of your application..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="app-uris">Redirect URIs *</Label>
                <Textarea
                  id="app-uris"
                  placeholder="https://myapp.com/callback, https://localhost:3000/callback"
                  value={formRedirectUris}
                  onChange={(e) => setFormRedirectUris(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Comma-separated list of valid redirect URIs.
                </p>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="app-logo">Logo URL</Label>
                <Input
                  id="app-logo"
                  placeholder="https://myapp.com/logo.png"
                  value={formLogoUrl}
                  onChange={(e) => setFormLogoUrl(e.target.value)}
                />
              </div>
              {formError && (
                <p className="text-sm text-destructive">{formError}</p>
              )}
            </div>
            <SheetFooter>
              <Button variant="outline" onClick={() => setIsSheetOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={isSaving}>
                {isSaving && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {editingApp ? "Save Changes" : "Create App"}
              </Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      </div>

      {/* Error banner */}
      {error && (
        <div className="rounded-md border border-destructive bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Secret reveal card (shown once after creation) */}
      {revealedSecret && (
        <Card className="border-amber-500/50 bg-amber-500/5">
          <CardHeader>
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-500 mt-0.5 shrink-0" />
              <div>
                <CardTitle className="text-base">
                  Save your client secret for &quot;{revealedSecret.appName}&quot;
                </CardTitle>
                <CardDescription className="text-amber-500/80">
                  This secret will only be shown once. Copy it now and store it
                  securely. You will not be able to retrieve it again.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2">
              <Label>Client ID</Label>
              <div className="flex gap-2">
                <Input
                  value={revealedSecret.clientId}
                  readOnly
                  className="font-mono text-sm bg-muted/50"
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() =>
                    copyToClipboard(revealedSecret.clientId, "secret-client-id")
                  }
                >
                  {copiedField === "secret-client-id" ? (
                    <Check className="h-4 w-4 text-green-500" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
            <div className="grid gap-2">
              <Label>Client Secret</Label>
              <div className="flex gap-2">
                <Input
                  value={revealedSecret.clientSecret}
                  readOnly
                  className="font-mono text-sm bg-muted/50"
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() =>
                    copyToClipboard(
                      revealedSecret.clientSecret,
                      "secret-client-secret"
                    )
                  }
                >
                  {copiedField === "secret-client-secret" ? (
                    <Check className="h-4 w-4 text-green-500" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => setRevealedSecret(null)}
            >
              I have saved the secret
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Apps grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* App list */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Your Apps</h2>

          {isLoading ? (
            <Card>
              <CardContent className="flex items-center justify-center py-12">
                <Loader2 className="h-5 w-5 animate-spin mr-2" />
                Loading apps...
              </CardContent>
            </Card>
          ) : apps.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <p>No apps registered yet.</p>
                <p className="text-sm">
                  Create one to start integrating with 1LLM.
                </p>
              </CardContent>
            </Card>
          ) : (
            apps.map((app) => (
              <Card key={app.id}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                        {app.logoUrl ? (
                          <img
                            src={app.logoUrl}
                            alt={app.name}
                            className="h-10 w-10 rounded-lg object-cover"
                          />
                        ) : (
                          <span className="text-primary font-bold">
                            {app.name.charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <CardTitle className="text-base truncate">
                          {app.name}
                        </CardTitle>
                        <CardDescription>
                          Created {formatDate(app.createdAt)}
                        </CardDescription>
                      </div>
                    </div>
                    <div>
                      {actionLoading[app.id] ? (
                        <div className="flex items-center justify-center h-8 w-8">
                          <Loader2 className="h-4 w-4 animate-spin" />
                        </div>
                      ) : (
                        <DropdownMenu>
                          <DropdownMenuTrigger render={<Button variant="ghost" className="h-8 w-8 p-0" />}>
                            <span className="sr-only">Open menu</span>
                            <MoreHorizontal className="h-4 w-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuGroup>
                              <DropdownMenuLabel>Actions</DropdownMenuLabel>
                              <DropdownMenuItem
                                className="gap-2"
                                onClick={() => openEditSheet(app)}
                              >
                                <Edit className="h-4 w-4" /> Edit
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="gap-2 text-destructive"
                                onClick={() => handleDelete(app.id)}
                              >
                                <Trash2 className="h-4 w-4" /> Delete
                              </DropdownMenuItem>
                            </DropdownMenuGroup>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {app.description && (
                    <p className="text-sm text-muted-foreground">
                      {app.description}
                    </p>
                  )}
                  <div className="grid gap-2">
                    <Label className="text-xs">Client ID</Label>
                    <div className="flex gap-2">
                      <Input
                        value={app.id}
                        readOnly
                        className="font-mono text-xs bg-muted/50 h-8"
                      />
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 shrink-0"
                        onClick={() =>
                          copyToClipboard(app.id, `client-id-${app.id}`)
                        }
                      >
                        {copiedField === `client-id-${app.id}` ? (
                          <Check className="h-3 w-3 text-green-500" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </Button>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5" />
                      <span>
                        {app.connectedUsers} connected user
                        {app.connectedUsers !== 1 ? "s" : ""}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Zap className="h-3.5 w-3.5" />
                      <span>{formatTokens(app.totalTokens)} tokens</span>
                    </div>
                  </div>
                  {app.isActive ? (
                    <Badge variant="default" className="bg-green-500 hover:bg-green-600">
                      Active
                    </Badge>
                  ) : (
                    <Badge variant="secondary">Inactive</Badge>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Documentation / Integration Guide */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Quick Start</h2>
          <Card>
            <CardHeader>
              <CardTitle>Integration</CardTitle>
              <CardDescription>
                Use the 1LLM SDK to connect your app.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-md bg-muted p-4 font-mono text-sm">
                <p className="text-muted-foreground"># Install the SDK</p>
                <p>npm install @1llm/sdk</p>
                <br />
                <p className="text-muted-foreground"># Initialize client</p>
                <p>{"import 1LLM from '@1llm/sdk'"}</p>
                <p>{"const client = new 1LLM({"}</p>
                <p className="pl-4">{"clientId: 'your-client-id',"}</p>
                <p className="pl-4">
                  {"clientSecret: process.env.LLM_SECRET"}
                </p>
                <p>{"})"}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>OAuth 2.1 Flow</CardTitle>
              <CardDescription>
                Authenticate users with PKCE-based authorization.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <div className="flex gap-3">
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  1
                </div>
                <p>
                  Redirect users to{" "}
                  <code className="text-xs bg-muted px-1 py-0.5 rounded">
                    /api/auth/oauth2/authorize
                  </code>{" "}
                  with your client_id and a PKCE code challenge.
                </p>
              </div>
              <div className="flex gap-3">
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  2
                </div>
                <p>
                  User approves access and is redirected back to your app with
                  an authorization code.
                </p>
              </div>
              <div className="flex gap-3">
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  3
                </div>
                <p>
                  Exchange the code for access and refresh tokens via{" "}
                  <code className="text-xs bg-muted px-1 py-0.5 rounded">
                    POST /api/auth/oauth2/token
                  </code>
                  .
                </p>
              </div>
              <div className="flex gap-3">
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  4
                </div>
                <p>
                  Use the access token to make LLM requests on behalf of the
                  user.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
