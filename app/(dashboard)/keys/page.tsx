"use client"

import { useEffect, useState, useCallback } from "react"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Separator } from "@/components/ui/separator"
import { MoreHorizontal, Plus, CheckCircle2, AlertCircle, Trash2, Edit, Loader2, ShieldCheck, Copy, Key, AlertTriangle, Clock } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type ExpiryPreset = "none" | "30d" | "60d" | "90d" | "1y" | "custom"

interface ProviderKeyInfo {
  id: string
  provider: string
  nickname: string
  status: string
  lastVerifiedAt: string | null
  expiresAt: string | null
  createdAt: string
  updatedAt: string
  keyHint: string
}

interface BoundProviderKey {
  providerKeyId: string
  provider: string
  nickname: string
}

interface ApiKeyInfo {
  id: string
  name: string
  keyPrefix: string
  lastUsedAt: string | null
  expiresAt: string | null
  revokedAt: string | null
  createdAt: string
  providerKeys: BoundProviderKey[]
}

// ---------------------------------------------------------------------------
// Client-side provider detection (mirrors lib/vault/providers.ts logic)
// ---------------------------------------------------------------------------

function detectProviderClient(key: string): string | null {
  if (key.startsWith("sk-ant-")) return "anthropic"
  if (key.startsWith("sk-")) return "openai"
  if (key.startsWith("gsk_")) return "groq"
  if (key.startsWith("AIza")) return "google"
  return null
}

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
// Expiry helpers
// ---------------------------------------------------------------------------

function computeExpiresAt(preset: ExpiryPreset, customDate: string): string | null {
  if (preset === "none") return null
  if (preset === "custom") {
    return customDate ? new Date(customDate + "T23:59:59").toISOString() : null
  }
  const now = new Date()
  const days = { "30d": 30, "60d": 60, "90d": 90, "1y": 365 }[preset]
  now.setDate(now.getDate() + days)
  return now.toISOString()
}

function getTomorrowStr(): string {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  return d.toISOString().split("T")[0]
}

function presetFromDate(expiresAt: string | null): ExpiryPreset {
  if (!expiresAt) return "none"
  const diff = Math.round((new Date(expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  if (diff >= 28 && diff <= 32) return "30d"
  if (diff >= 58 && diff <= 62) return "60d"
  if (diff >= 88 && diff <= 92) return "90d"
  if (diff >= 360 && diff <= 370) return "1y"
  return "custom"
}

function customDateFromExpiry(expiresAt: string | null): string {
  if (!expiresAt) return ""
  return new Date(expiresAt).toISOString().split("T")[0]
}

function formatExpiry(expiresAt: string | null): { label: string; warning: "expired" | "expiring" | null } {
  if (!expiresAt) return { label: "Never", warning: null }
  const exp = new Date(expiresAt)
  const now = new Date()
  const diffMs = exp.getTime() - now.getTime()
  const diffDays = diffMs / (1000 * 60 * 60 * 24)
  const label = exp.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
  if (diffMs < 0) return { label, warning: "expired" }
  if (diffDays <= 7) return { label, warning: "expiring" }
  return { label, warning: null }
}

// ---------------------------------------------------------------------------
// Page component
// ---------------------------------------------------------------------------

export default function KeysPage() {
  const [keys, setKeys] = useState<ProviderKeyInfo[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Dialog state (add / edit)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingKey, setEditingKey] = useState<ProviderKeyInfo | null>(null)
  const [formNickname, setFormNickname] = useState("")
  const [formKey, setFormKey] = useState("")
  const [detectedProvider, setDetectedProvider] = useState<string | null>(null)
  const [providerManuallySet, setProviderManuallySet] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [testResult, setTestResult] = useState<null | "valid" | "invalid" | "testing">(null)
  const [formExpiry, setFormExpiry] = useState<ExpiryPreset>("none")
  const [formCustomDate, setFormCustomDate] = useState("")

  // Per-key action loading (keyed by key id)
  const [actionLoading, setActionLoading] = useState<Record<string, string>>({})

  // 1LLM API keys state
  const [apiKeys, setApiKeys] = useState<ApiKeyInfo[]>([])
  const [apiKeysLoading, setApiKeysLoading] = useState(true)
  const [apiKeysError, setApiKeysError] = useState<string | null>(null)
  const [apiKeyActionLoading, setApiKeyActionLoading] = useState<Record<string, boolean>>({})

  // Generate key dialog state
  const [isGenerateDialogOpen, setIsGenerateDialogOpen] = useState(false)
  const [generateKeyName, setGenerateKeyName] = useState("")
  const [selectedProviderKeyIds, setSelectedProviderKeyIds] = useState<Set<string>>(new Set())
  const [isGenerating, setIsGenerating] = useState(false)
  const [generateError, setGenerateError] = useState<string | null>(null)
  const [generateKeyExpiry, setGenerateKeyExpiry] = useState<ExpiryPreset>("none")
  const [generateKeyCustomDate, setGenerateKeyCustomDate] = useState("")

  // Key reveal dialog state (shown after generation)
  const [revealedKey, setRevealedKey] = useState<string | null>(null)
  const [revealedKeyName, setRevealedKeyName] = useState<string>("")
  const [isRevealDialogOpen, setIsRevealDialogOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  // Revoke confirmation dialog state
  const [revokeTarget, setRevokeTarget] = useState<ApiKeyInfo | null>(null)
  const [isRevokeDialogOpen, setIsRevokeDialogOpen] = useState(false)

  // ---------------------------------------------------------------------------
  // Fetch keys
  // ---------------------------------------------------------------------------

  const fetchKeys = useCallback(async () => {
    try {
      setError(null)
      const res = await fetch("/api/keys")
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? "Failed to fetch keys")
      }
      const data: ProviderKeyInfo[] = await res.json()
      setKeys(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch keys")
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchKeys()
  }, [fetchKeys])

  // ---------------------------------------------------------------------------
  // Fetch 1LLM API keys
  // ---------------------------------------------------------------------------

  const fetchApiKeys = useCallback(async () => {
    try {
      setApiKeysError(null)
      const res = await fetch("/api/api-keys")
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? "Failed to fetch API keys")
      }
      const data: ApiKeyInfo[] = await res.json()
      // Filter out revoked keys for display
      setApiKeys(data.filter((k) => !k.revokedAt))
    } catch (err) {
      setApiKeysError(err instanceof Error ? err.message : "Failed to fetch API keys")
    } finally {
      setApiKeysLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchApiKeys()
  }, [fetchApiKeys])

  // ---------------------------------------------------------------------------
  // Auto-detect provider as user types
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (!providerManuallySet) {
      if (formKey.length > 0) {
        setDetectedProvider(detectProviderClient(formKey))
      } else {
        setDetectedProvider(null)
      }
    }
  }, [formKey, providerManuallySet])

  // Reset test result when key or provider changes
  useEffect(() => {
    setTestResult(null)
  }, [formKey, detectedProvider])

  // ---------------------------------------------------------------------------
  // Open sheet for adding
  // ---------------------------------------------------------------------------

  function openAddDialog() {
    setEditingKey(null)
    setFormNickname("")
    setFormKey("")
    setDetectedProvider(null)
    setProviderManuallySet(false)
    setFormError(null)
    setTestResult(null)
    setFormExpiry("none")
    setFormCustomDate("")
    setIsDialogOpen(true)
  }

  // ---------------------------------------------------------------------------
  // Open sheet for editing
  // ---------------------------------------------------------------------------

  function openEditDialog(key: ProviderKeyInfo) {
    setEditingKey(key)
    setFormNickname(key.nickname)
    setFormKey("")
    setDetectedProvider(null)
    setProviderManuallySet(false)
    setFormError(null)
    setTestResult(null)
    setFormExpiry(presetFromDate(key.expiresAt))
    setFormCustomDate(customDateFromExpiry(key.expiresAt))
    setIsDialogOpen(true)
  }

  // ---------------------------------------------------------------------------
  // Test key (without saving)
  // ---------------------------------------------------------------------------

  async function handleTestKey() {
    if (!formKey.trim() || !detectedProvider) return
    setTestResult("testing")
    try {
      const res = await fetch("/api/keys/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: detectedProvider, key: formKey.trim() }),
      })
      if (!res.ok) {
        setTestResult("invalid")
        return
      }
      const data = await res.json()
      setTestResult(data.valid ? "valid" : "invalid")
    } catch {
      setTestResult("invalid")
    }
  }

  // ---------------------------------------------------------------------------
  // Save (add or edit)
  // ---------------------------------------------------------------------------

  async function handleSave() {
    setFormError(null)
    setIsSaving(true)

    try {
      if (editingKey) {
        // PATCH — update existing key
        const body: Record<string, unknown> = {}
        if (formNickname.trim() && formNickname.trim() !== editingKey.nickname) {
          body.nickname = formNickname.trim()
        }
        if (formKey.trim()) {
          body.key = formKey.trim()
        }
        const newExpiresAt = computeExpiresAt(formExpiry, formCustomDate)
        if (newExpiresAt !== editingKey.expiresAt) {
          body.expiresAt = newExpiresAt
        }
        if (Object.keys(body).length === 0) {
          setIsDialogOpen(false)
          return
        }

        const res = await fetch(`/api/keys/${editingKey.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })

        if (!res.ok) {
          const data = await res.json().catch(() => ({}))
          throw new Error(data.error ?? "Failed to update key")
        }
      } else {
        // POST — create new key
        if (!formNickname.trim()) {
          setFormError("Nickname is required")
          return
        }
        if (!formKey.trim()) {
          setFormError("API key is required")
          return
        }

        const body: Record<string, unknown> = {
          nickname: formNickname.trim(),
          key: formKey.trim(),
        }

        // If we detected a provider, include it; otherwise let the server detect
        if (detectedProvider) {
          body.provider = detectedProvider
        }

        const expiresAt = computeExpiresAt(formExpiry, formCustomDate)
        if (expiresAt) {
          body.expiresAt = expiresAt
        }

        const res = await fetch("/api/keys", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })

        if (!res.ok) {
          const data = await res.json().catch(() => ({}))
          throw new Error(data.error ?? "Failed to add key")
        }
      }

      setIsDialogOpen(false)
      setFormNickname("")
      setFormKey("")
      setDetectedProvider(null)
      await fetchKeys()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setIsSaving(false)
    }
  }

  // ---------------------------------------------------------------------------
  // Delete key
  // ---------------------------------------------------------------------------

  async function handleDelete(keyId: string) {
    setActionLoading((prev) => ({ ...prev, [keyId]: "delete" }))
    try {
      const res = await fetch(`/api/keys/${keyId}`, { method: "DELETE" })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? "Failed to delete key")
      }
      await fetchKeys()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete key")
    } finally {
      setActionLoading((prev) => {
        const next = { ...prev }
        delete next[keyId]
        return next
      })
    }
  }

  // ---------------------------------------------------------------------------
  // Verify key
  // ---------------------------------------------------------------------------

  async function handleVerify(keyId: string) {
    setActionLoading((prev) => ({ ...prev, [keyId]: "verify" }))
    try {
      const res = await fetch(`/api/keys/${keyId}/verify`, { method: "POST" })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? "Failed to verify key")
      }
      await fetchKeys()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to verify key")
    } finally {
      setActionLoading((prev) => {
        const next = { ...prev }
        delete next[keyId]
        return next
      })
    }
  }

  // ---------------------------------------------------------------------------
  // Generate 1LLM API key
  // ---------------------------------------------------------------------------

  async function handleGenerateApiKey() {
    if (!generateKeyName.trim()) {
      setGenerateError("Name is required")
      return
    }

    setGenerateError(null)
    setIsGenerating(true)

    try {
      const payload: { name: string; expiresAt?: string; providerKeyIds?: string[] } = { name: generateKeyName.trim() }
      const expiresAt = computeExpiresAt(generateKeyExpiry, generateKeyCustomDate)
      if (expiresAt) {
        payload.expiresAt = expiresAt
      }
      if (selectedProviderKeyIds.size > 0) {
        payload.providerKeyIds = Array.from(selectedProviderKeyIds)
      }
      const res = await fetch("/api/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? "Failed to generate API key")
      }

      const data = await res.json()

      // Close the generate dialog and open the reveal dialog
      setIsGenerateDialogOpen(false)
      setGenerateKeyName("")
      setRevealedKey(data.rawKey)
      setRevealedKeyName(data.name)
      setCopied(false)
      setIsRevealDialogOpen(true)

      // Refresh the list
      await fetchApiKeys()
    } catch (err) {
      setGenerateError(err instanceof Error ? err.message : "Failed to generate API key")
    } finally {
      setIsGenerating(false)
    }
  }

  // ---------------------------------------------------------------------------
  // Revoke 1LLM API key
  // ---------------------------------------------------------------------------

  async function handleRevokeApiKey(keyId: string) {
    setApiKeyActionLoading((prev) => ({ ...prev, [keyId]: true }))
    try {
      const res = await fetch(`/api/api-keys/${keyId}`, { method: "DELETE" })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? "Failed to revoke API key")
      }
      setIsRevokeDialogOpen(false)
      setRevokeTarget(null)
      await fetchApiKeys()
    } catch (err) {
      setApiKeysError(err instanceof Error ? err.message : "Failed to revoke API key")
    } finally {
      setApiKeyActionLoading((prev) => {
        const next = { ...prev }
        delete next[keyId]
        return next
      })
    }
  }

  // ---------------------------------------------------------------------------
  // Copy to clipboard
  // ---------------------------------------------------------------------------

  async function handleCopyKey() {
    if (!revealedKey) return
    try {
      await navigator.clipboard.writeText(revealedKey)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback: select text for manual copy
    }
  }

  // ---------------------------------------------------------------------------
  // Format date helper
  // ---------------------------------------------------------------------------

  function formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    })
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Keys Management</h1>
        <Button className="gap-2" onClick={openAddDialog}>
          <Plus className="h-4 w-4" /> Add Key
        </Button>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingKey ? "Edit Provider Key" : "Add New Provider Key"}</DialogTitle>
              <DialogDescription>
                {editingKey
                  ? "Update the nickname or replace the API key. Leave the key field empty to keep the current key."
                  : "Add your LLM provider API key here. We'll encrypt it and store it securely."}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="nickname">Nickname</Label>
                <Input
                  id="nickname"
                  placeholder="e.g. OpenAI Production"
                  value={formNickname}
                  onChange={(e) => setFormNickname(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="key">API Key</Label>
                <div className="relative">
                  <Input
                    id="key"
                    type="password"
                    placeholder={editingKey ? "Leave empty to keep current key" : "sk-..."}
                    value={formKey}
                    onChange={(e) => setFormKey(e.target.value)}
                  />
                </div>
              </div>
              <div className="grid gap-2">
                <Label>Provider</Label>
                <Select
                  value={detectedProvider ?? "__auto__"}
                  onValueChange={(value) => {
                    if (!value || value === "__auto__") {
                      setProviderManuallySet(false)
                      setDetectedProvider(
                        formKey.length > 0 ? detectProviderClient(formKey) : null
                      )
                    } else {
                      setProviderManuallySet(true)
                      setDetectedProvider(value)
                    }
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Auto-detect">
                      {detectedProvider ? formatProviderName(detectedProvider) : "Auto-detect"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__auto__">Auto-detect</SelectItem>
                    {Object.keys({
                      openai: "OpenAI",
                      anthropic: "Anthropic",
                      google: "Google",
                      groq: "Groq",
                      mistral: "Mistral",
                      perplexity: "Perplexity",
                      together: "Together",
                      cohere: "Cohere",
                    }).map((provider) => (
                      <SelectItem key={provider} value={provider}>
                        {formatProviderName(provider)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!formKey.trim() || !detectedProvider || testResult === "testing"}
                  onClick={handleTestKey}
                >
                  {testResult === "testing" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Test Key
                </Button>
                {testResult === "valid" && (
                  <span className="flex items-center gap-1 text-sm text-green-600">
                    <CheckCircle2 className="h-4 w-4" /> Key is valid
                  </span>
                )}
                {testResult === "invalid" && (
                  <span className="flex items-center gap-1 text-sm text-destructive">
                    <AlertCircle className="h-4 w-4" /> Key is invalid
                  </span>
                )}
              </div>
              <div className="grid gap-2">
                <Label>Expiry</Label>
                <Select value={formExpiry} onValueChange={(v) => setFormExpiry(v as ExpiryPreset)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No expiry</SelectItem>
                    <SelectItem value="30d">30 days</SelectItem>
                    <SelectItem value="60d">60 days</SelectItem>
                    <SelectItem value="90d">90 days</SelectItem>
                    <SelectItem value="1y">1 year</SelectItem>
                    <SelectItem value="custom">Custom</SelectItem>
                  </SelectContent>
                </Select>
                {formExpiry === "custom" && (
                  <Input
                    type="date"
                    min={getTomorrowStr()}
                    value={formCustomDate}
                    onChange={(e) => setFormCustomDate(e.target.value)}
                  />
                )}
              </div>
              {formError && (
                <p className="text-sm text-destructive">{formError}</p>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={isSaving}>
                {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {editingKey ? "Save Changes" : "Save"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {error && (
        <div className="rounded-md border border-destructive bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nickname</TableHead>
              <TableHead>Provider</TableHead>
              <TableHead>Key</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Expires</TableHead>
              <TableHead className="w-[100px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center">
                  <div className="flex items-center justify-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading keys...
                  </div>
                </TableCell>
              </TableRow>
            ) : keys.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                  No provider keys yet. Add one to get started.
                </TableCell>
              </TableRow>
            ) : (
              keys.map((key) => (
                <TableRow key={key.id}>
                  <TableCell className="font-medium">{key.nickname}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="h-6 w-6 rounded-full bg-muted flex items-center justify-center text-[10px] font-bold">
                        {formatProviderName(key.provider)[0]}
                      </div>
                      {formatProviderName(key.provider)}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {key.keyHint}
                  </TableCell>
                  <TableCell>
                    {key.status === "verified" ? (
                      <Badge variant="default" className="bg-green-500 hover:bg-green-600">
                        <div className="flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3" /> Verified
                        </div>
                      </Badge>
                    ) : (
                      <Popover>
                        <PopoverTrigger
                          render={
                            <Badge
                              variant="destructive"
                              className="cursor-pointer"
                            >
                              <div className="flex items-center gap-1">
                                <AlertCircle className="h-3 w-3" /> {key.status === "pending" ? "Pending" : "Invalid"}
                              </div>
                            </Badge>
                          }
                        />
                        <PopoverContent className="w-64">
                          <div className="grid gap-3">
                            <p className="text-sm text-muted-foreground">
                              {key.status === "pending"
                                ? "This key hasn't been verified yet."
                                : "This key failed verification."}
                            </p>
                            <Button
                              size="sm"
                              className="w-full gap-2"
                              disabled={actionLoading[key.id] === "verify"}
                              onClick={() => handleVerify(key.id)}
                            >
                              {actionLoading[key.id] === "verify" ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <ShieldCheck className="h-4 w-4" />
                              )}
                              Verify Now
                            </Button>
                          </div>
                        </PopoverContent>
                      </Popover>
                    )}
                  </TableCell>
                  <TableCell className="text-sm">
                    {(() => {
                      const { label, warning } = formatExpiry(key.expiresAt)
                      if (warning === "expired") return <Badge variant="destructive" className="gap-1"><Clock className="h-3 w-3" /> Expired</Badge>
                      if (warning === "expiring") return <Badge variant="outline" className="gap-1 border-yellow-500 text-yellow-600"><Clock className="h-3 w-3" /> {label}</Badge>
                      return <span className="text-muted-foreground">{label}</span>
                    })()}
                  </TableCell>
                  <TableCell>
                    {actionLoading[key.id] ? (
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
                              onClick={() => handleVerify(key.id)}
                            >
                              <ShieldCheck className="h-4 w-4" /> Verify
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="gap-2"
                              onClick={() => openEditDialog(key)}
                            >
                              <Edit className="h-4 w-4" /> Edit
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="gap-2 text-destructive"
                              onClick={() => handleDelete(key.id)}
                            >
                              <Trash2 className="h-4 w-4" /> Delete
                            </DropdownMenuItem>
                          </DropdownMenuGroup>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* ------------------------------------------------------------------- */}
      {/* 1LLM API Keys Section                                               */}
      {/* ------------------------------------------------------------------- */}

      <Separator className="my-2" />

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">1LLM API Keys</h2>
          <p className="text-sm text-muted-foreground">
            Generate API keys to access 1LLM programmatically.
          </p>
        </div>
        <Button
          className="gap-2"
          onClick={() => {
            setGenerateKeyName("")
            setSelectedProviderKeyIds(new Set())
            setGenerateError(null)
            setGenerateKeyExpiry("none")
            setGenerateKeyCustomDate("")
            setIsGenerateDialogOpen(true)
          }}
        >
          <Key className="h-4 w-4" /> Generate API Key
        </Button>
      </div>

      {apiKeysError && (
        <div className="rounded-md border border-destructive bg-destructive/10 p-3 text-sm text-destructive">
          {apiKeysError}
        </div>
      )}

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Key</TableHead>
              <TableHead>Provider Keys</TableHead>
              <TableHead>Created</TableHead>
              <TableHead>Expires</TableHead>
              <TableHead>Last Used</TableHead>
              <TableHead className="w-[100px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {apiKeysLoading ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center">
                  <div className="flex items-center justify-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading API keys...
                  </div>
                </TableCell>
              </TableRow>
            ) : apiKeys.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                  No API keys generated yet.
                </TableCell>
              </TableRow>
            ) : (
              apiKeys.map((apiKey) => (
                <TableRow key={apiKey.id}>
                  <TableCell className="font-medium">{apiKey.name}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {apiKey.keyPrefix}...
                  </TableCell>
                  <TableCell>
                    {apiKey.providerKeys.length === 0 ? (
                      <span className="text-xs text-muted-foreground">All keys</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {apiKey.providerKeys.map((pk) => (
                          <Badge key={pk.providerKeyId} variant="outline" className="text-[10px] h-5">
                            {pk.nickname}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDate(apiKey.createdAt)}
                  </TableCell>
                  <TableCell className="text-sm">
                    {(() => {
                      const { label, warning } = formatExpiry(apiKey.expiresAt)
                      if (warning === "expired") return <Badge variant="destructive" className="gap-1"><Clock className="h-3 w-3" /> Expired</Badge>
                      if (warning === "expiring") return <Badge variant="outline" className="gap-1 border-yellow-500 text-yellow-600"><Clock className="h-3 w-3" /> {label}</Badge>
                      return <span className="text-muted-foreground">{label}</span>
                    })()}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {apiKey.lastUsedAt ? formatDate(apiKey.lastUsedAt) : "Never"}
                  </TableCell>
                  <TableCell>
                    {apiKeyActionLoading[apiKey.id] ? (
                      <div className="flex items-center justify-center h-8 w-8">
                        <Loader2 className="h-4 w-4 animate-spin" />
                      </div>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="gap-1.5 text-destructive hover:text-destructive"
                        onClick={() => {
                          setRevokeTarget(apiKey)
                          setIsRevokeDialogOpen(true)
                        }}
                      >
                        <Trash2 className="h-4 w-4" /> Revoke
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Generate API Key Dialog */}
      <AlertDialog open={isGenerateDialogOpen} onOpenChange={setIsGenerateDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Generate API Key</AlertDialogTitle>
            <AlertDialogDescription>
              Give your API key a name to help you identify it later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="api-key-name">Key Name</Label>
              <Input
                id="api-key-name"
                placeholder="e.g. Production Backend"
                value={generateKeyName}
                onChange={(e) => setGenerateKeyName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    handleGenerateApiKey()
                  }
                }}
              />
            </div>
            <div className="grid gap-2">
              <Label>Expiry</Label>
              <Select value={generateKeyExpiry} onValueChange={(v) => setGenerateKeyExpiry(v as ExpiryPreset)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No expiry</SelectItem>
                  <SelectItem value="30d">30 days</SelectItem>
                  <SelectItem value="60d">60 days</SelectItem>
                  <SelectItem value="90d">90 days</SelectItem>
                  <SelectItem value="1y">1 year</SelectItem>
                  <SelectItem value="custom">Custom</SelectItem>
                </SelectContent>
              </Select>
              {generateKeyExpiry === "custom" && (
                <Input
                  type="date"
                  min={getTomorrowStr()}
                  value={generateKeyCustomDate}
                  onChange={(e) => setGenerateKeyCustomDate(e.target.value)}
                />
              )}
            </div>
            {keys.length > 0 && (
              <div className="grid gap-2">
                <Label>Provider Keys (optional)</Label>
                <p className="text-xs text-muted-foreground">
                  Select which provider keys this API key can use. Leave empty to allow all.
                </p>
                <div className="max-h-40 overflow-y-auto rounded-md border p-1 space-y-1">
                  {keys.map((pk) => {
                    const isSelected = selectedProviderKeyIds.has(pk.id)
                    return (
                      <button
                        key={pk.id}
                        type="button"
                        className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors ${isSelected
                          ? "bg-primary/10 text-primary"
                          : "hover:bg-muted"
                          }`}
                        onClick={() => {
                          setSelectedProviderKeyIds((prev) => {
                            const next = new Set(prev)
                            if (next.has(pk.id)) {
                              next.delete(pk.id)
                            } else {
                              next.add(pk.id)
                            }
                            return next
                          })
                        }}
                      >
                        <div className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${isSelected ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/30"
                          }`}>
                          {isSelected && <CheckCircle2 className="h-3 w-3" />}
                        </div>
                        <span className="truncate">{pk.nickname}</span>
                        <Badge variant="outline" className="ml-auto text-[10px] h-5 shrink-0">
                          {formatProviderName(pk.provider)}
                        </Badge>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
            {generateError && (
              <p className="text-sm text-destructive">{generateError}</p>
            )}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setIsGenerateDialogOpen(false)}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleGenerateApiKey} disabled={isGenerating}>
              {isGenerating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Generate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Key Reveal Dialog (shown once after generation) */}
      <AlertDialog open={isRevealDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setIsRevealDialogOpen(false)
          setRevealedKey(null)
        }
      }}>
        <AlertDialogContent className="max-w-3xl!">
          <AlertDialogHeader>
            <AlertDialogTitle>API Key Generated</AlertDialogTitle>
            <AlertDialogDescription>
              Your new API key <span className="font-medium text-foreground">{revealedKeyName}</span> has been created.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="grid gap-3">
            <div className="rounded-lg border bg-muted/50 p-4">
              <div className="flex flex-col gap-2">
                <code className="block break-all font-mono text-sm">
                  {revealedKey}
                </code>
                <Button
                  variant="default"
                  size="sm"
                  className="shrink-0 gap-1.5 self-start"
                  onClick={handleCopyKey}
                >
                  {copied ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy
                    </>
                  )}
                </Button>
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-lg border border-yellow-500/30 bg-yellow-500/10 p-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-yellow-600 dark:text-yellow-500" />
              <p className="text-sm text-yellow-800 dark:text-yellow-200">
                This key will not be shown again. Copy it now and store it securely.
              </p>
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => {
              setIsRevealDialogOpen(false)
              setRevealedKey(null)
            }}>
              Done
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Revoke Confirmation Dialog */}
      <AlertDialog open={isRevokeDialogOpen} onOpenChange={setIsRevokeDialogOpen}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke API Key</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to revoke <span className="font-medium text-foreground">{revokeTarget?.name}</span>? This action cannot be undone, and any applications using this key will stop working immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              setIsRevokeDialogOpen(false)
              setRevokeTarget(null)
            }}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => revokeTarget && handleRevokeApiKey(revokeTarget.id)}
              disabled={revokeTarget ? !!apiKeyActionLoading[revokeTarget.id] : false}
            >
              {revokeTarget && apiKeyActionLoading[revokeTarget.id] && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Revoke Key
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
