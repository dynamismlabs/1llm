import { redirect } from "next/navigation"
import { headers } from "next/headers"
import { auth } from "@/lib/auth"
import { getKeys } from "@/lib/vault/service"
import { scopeToHumanReadable } from "@/lib/oauth/scopes"
import ConsentForm from "./consent-form"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface PageProps {
  searchParams: Promise<{
    client_id?: string
    scope?: string
  }>
}

// ---------------------------------------------------------------------------
// OAuth Consent Screen (Server Component)
// ---------------------------------------------------------------------------

export default async function OAuthConsentPage({ searchParams }: PageProps) {
  const params = await searchParams

  const clientId = params.client_id ?? ""
  const scope = params.scope ?? ""

  // -------------------------------------------------------------------------
  // 1. Check session — redirect to login if not authenticated
  // -------------------------------------------------------------------------

  const session = await auth.api.getSession({
    headers: await headers(),
  })

  if (!session) {
    const callbackParams = new URLSearchParams()
    if (clientId) callbackParams.set("client_id", clientId)
    if (scope) callbackParams.set("scope", scope)

    const callbackUrl = `/oauth/consent?${callbackParams.toString()}`
    redirect(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`)
  }

  // -------------------------------------------------------------------------
  // 2. Fetch client info from plugin
  // -------------------------------------------------------------------------

  let clientName = "Unknown App"
  let clientLogo: string | null = null

  if (clientId) {
    try {
      const client = await auth.api.getOAuthClientPublic({
        query: { client_id: clientId },
      })
      if (client) {
        clientName = (client.client_name as string) ?? clientName
        clientLogo = (client.logo_uri as string | null) ?? null
      }
    } catch {
      // Client not found — show with unknown name
    }
  }

  // -------------------------------------------------------------------------
  // 3. Fetch user's provider keys
  // -------------------------------------------------------------------------

  const keys = await getKeys(session.user.id)

  // -------------------------------------------------------------------------
  // 4. Parse scopes
  // -------------------------------------------------------------------------

  const scopes = scope.split(" ").filter(Boolean)
  const providerScopes = scopes.filter((s) => s.startsWith("provider:"))
  const oidcScopes = scopes.filter((s) => !s.startsWith("provider:"))
  const scopeDescriptions = scopes.map(scopeToHumanReadable)

  // -------------------------------------------------------------------------
  // 5. Serialize keys for client component (Dates -> strings)
  // -------------------------------------------------------------------------

  const serializedKeys = keys.map((k) => ({
    id: k.id,
    provider: k.provider,
    nickname: k.nickname,
    status: k.status,
    lastVerifiedAt: k.lastVerifiedAt?.toISOString() ?? null,
    createdAt: k.createdAt.toISOString(),
    updatedAt: k.updatedAt.toISOString(),
    keyHint: k.keyHint,
  }))

  // -------------------------------------------------------------------------
  // 6. Render the consent form
  // -------------------------------------------------------------------------

  return (
    <ConsentForm
      clientId={clientId}
      clientName={clientName}
      clientLogo={clientLogo}
      scopes={scopes}
      providerScopes={providerScopes}
      oidcScopes={oidcScopes}
      scopeDescriptions={scopeDescriptions}
      keys={serializedKeys}
    />
  )
}
