<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Security reviewers: after every build, review against the INSA technical enforcer and the Cloudflare security-audit skill (uploaded by the owner). Why: owner mandate.
- Design follows the Eskambar design system; tokens live only in src/styles.css. Why: single source of styling.
- Portal UI must not ship machine-translated Amharic; use only owner-reviewed text. Why: plan rule O4.
- Residents are not Cloud Auth users: identity is an OTP-backed opaque session (HttpOnly SameSite=Strict cookie, only its hash stored). Why: plan decision D2.
- All portal data lives in tables with no browser grants; access only via `public.portal_*` SQL functions executable by service_role, called from server functions in src/lib/portal.functions.ts. Why: identity and ownership are enforced inside the database.
- SMS keys are server secrets (SMSETHIOPIA_API_KEY primary; AFROMESSAGE_TOKEN/IDENTIFIER_ID/SENDER fallback); codes are generated and checked in the database, never by the provider. Why: plan D3/D4.
- Portal errors reach the browser only as generic codes; never return provider or database text. Why: INSA C-07.
- eHarari integration goes only through src/lib/eharari.server.ts (outbound, HMAC-signed) and /api/public/eharari/events (inbound, signature checked first); demo mode when EHARARI_BASE_URL is unset. Why: the two systems stay separate with no shared database.

- Resident numbers are exactly 12 digits (woreda 2 + kebele 2 + year 2 + sequence 6), matching eHarari. Why: same identifier in both systems.
