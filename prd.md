# 1LLM

A universal API key vault for LLMs. Users securely store their own provider keys, then grant third-party apps scoped access via OAuth. Apps call your OpenRouter-compatible API, you proxy to the provider, track tokens, and bill a small per-token fee. Think of it as "1Password for LLM keys, with an OAuth gateway."

## MVP Screens

### 1. Dashboard

Top summary cards: total tokens this cycle, monthly cost, stored keys count, connected apps count. Below, a real-time-ish activity log table — timestamp, app name, provider, model, tokens in/out, cost. Filterable by app and provider. This is the "what's happening right now" view.

### 2. Keys Management

Table of stored keys: nickname, provider (logo + name), masked key preview, status badge (verified/invalid/expired), kebab menu (edit, test, delete). **Add Key drawer:** provider selector (auto-detect from key prefix when possible), nickname field, masked paste input, "Verify Key" button that fires a lightweight test call. Green checkmark on success enables save; inline error on failure with guidance. Bulk actions for power users with many keys.

### 3. Connected Apps

List of apps with OAuth access. Each row: app name/icon, provider logo chips showing which keys it can access, date connected, token usage, revoke button. Clicking a row opens the detail view.

### 4. App Detail / Permissions

App metadata up top (name, developer, description, redirect URI). Checklist of user's stored keys with toggles controlling which ones this app can use. Usage chart (tokens over time by provider) for this specific app. Rate limit override field (optional per-app token cap). Revoke access at the bottom.

### 5. Usage & Billing

Date range picker. Stacked area/bar chart of tokens over time, colored by provider. Breakdown table: app × provider × model → tokens → cost. Billing summary card (tokens × rate = amount). Payment method management (Stripe). Invoice history.

### 6. Developer Portal

For app builders integrating 1LLM. Register an app (name, logo, redirect URIs, description) → receive client ID + secret. List of their registered apps with stats (connected users, aggregate token volume). Inline OAuth flow reference and example snippets. This can live as a tab/subsection rather than a full separate area.

### 7. Settings

Account details, password, default rate limits across all apps, notification preferences (alerts when usage spikes or a key goes invalid). Light touch — just the essentials.

---

Seven screens total. The data model flows cleanly: **Keys → Permissions → Apps → Usage Logs**, which extends naturally when you add hosted LLMs as an internal "provider" later.
