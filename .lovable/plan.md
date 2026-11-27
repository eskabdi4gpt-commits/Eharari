# Connecting the Resident Portal to eHarari (two separate systems)

## Goal
The portal stays its own app, database and domain. eHarari stays the source of truth for residents, woredas and services. They talk only through a narrow, signed API — never shared databases, never shared logins.

```text
 Resident phone ──► Portal (own Cloud DB) ──signed API──► eHarari API layer ──► Resident register
                         ▲                                     │
                         └──────── signed webhooks ◄───────────┘ (status changes, staff notes)
```

## What each side owns
- **eHarari (master):** resident register, phone numbers, woredas, service catalogue, fees, staff decisions, official application numbers.
- **Portal (owner of the online journey):** SMS sign-in codes, resident sessions, drafts, uploads before submission, its own audit log.
- The portal keeps only a minimal cached copy (resident number, name, woreda, phone hash, last 2 digits) — no full register copy.

## Data flows
1. **Sign-in check** — portal asks eHarari "does resident X with phone hash H exist and is active, adult, woreda enabled?" Answer: yes/no plus minimal profile. Phone is sent hashed. Decoy behaviour stays in the portal so answers never reveal who exists.
2. **Catalogue sync** — portal pulls woredas and services every few hours (or on eHarari webhook) and caches them.
3. **Submit** — on submit the portal pushes the application to eHarari; eHarari returns its official number. If eHarari is down, the application stays "queued" and retries with backoff; the resident sees "Received".
4. **Status back** — eHarari sends signed webhooks (needs info, accepted, rejected, ready at office). Portal updates status and staff note.
5. **Documents** — stored in the portal's private storage; eHarari staff get short-lived signed links (or the file is pushed on submit).

## Security (INSA + Cloudflare review)
- Service-to-service auth: mutual TLS or a client-credentials token per direction, plus an HMAC signature with timestamp and request ID on every call/webhook (replay window 5 min).
- Separate keys per direction, stored as server secrets, rotatable.
- Allowlist of portal egress IPs at eHarari; webhook endpoint under the portal's public API path verifies signature before anything else.
- Strict schemas both ways; unknown fields rejected; generic errors only.
- Every cross-system call logged (who, what, request ID, result) on both sides; no codes, phones or document contents in logs.
- Least data: eHarari never receives SMS codes or session data; portal never receives staff identities beyond a display role.

## Delivery steps
1. Agree the API contract with the eHarari team (OpenAPI document: 5 endpoints + 1 webhook).
2. Add an "eHarari adapter" in the portal with a demo mode (current local data) and live mode — switchable in the admin settings page.
3. Build the outbound queue + retry for submissions.
4. Build the signed webhook receiver for status updates.
5. Catalogue/woreda sync job.
6. Joint test on staging with test residents; INSA documentation (DFD, API doc, test scope) updated.
7. Cut-over per woreda (portal_enabled flag).

## What I need from you / the eHarari team
- Does eHarari already have an API? Base URL for staging, auth method, and its docs.
- Who on the eHarari side can add a webhook sender and approve the contract.
- Is the resident number format the same across all woredas?

## Technical details
- Adapter interface in a server-only module: `lookupResident`, `listCatalog`, `submitApplication`, `getStatus`; live implementation behind `EHARARI_BASE_URL`, `EHARARI_CLIENT_ID/SECRET`, `EHARARI_WEBHOOK_SECRET`.
- New table `portal_outbox` (application_id, attempts, next_try_at, last_result) processed by a protected cron route.
- `portal_otp_issue` changes to call the adapter's lookup instead of the local `resident` table; local table becomes a cache keyed by resident_number with `synced_at`.
- Webhook route: `/api/public/eharari/events`, HMAC-SHA256 over raw body, timing-safe compare, idempotent by event ID.
