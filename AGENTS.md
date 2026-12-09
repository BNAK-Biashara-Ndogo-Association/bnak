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

- Keep the shared WhatsApp contact shortcut in the site layout so every public page offers the same contact number without duplicating chat systems.
- Keep partner names in the existing shared content list and render listings only on the Partners page to preserve a single source of truth.
- Keep one root account-state subscriber and verify identities with getUser; session-driven controls must offer sign-out with cache teardown.
- Use detached non-persisting signup clients for assisted account creation so a helper's session is never replaced by another person's account.
- Assisted registration requires a signed-in helper and the applicant's mobile number. Applicant email is optional. Save pending KYC before creating the applicant account. After a verified Daraja receipt, idempotent server-only completion creates the account using the supplied email or unverified mobile number and transfers documents, preserving helper-scoped tracking.
- Kenya KYC drafts autosave to owner-scoped kenya_kyc_drafts (assisted drafts in assisted_kyc_drafts) with a stable application UUID; a verified membership payment activates complete KYC and assigns the member number in the database.
- Kenya self and assisted KYC collect identity numbers in the existing id_number column, not new ID photos; retain historical photo paths and activation compatibility so older applications remain payable.
- Store account names and phones in owner-scoped profiles; new membership applications and KYC upload folders must use the verified account ID and remain pending until real payment and verification exist.
- Ordinary signed-in visitors are not staff; broad application access remains restricted to backend service access, while members can read only their own membership applications and documents.
- Key event fee settings to the dates in the existing event list to avoid duplicating the event catalog; only backend service access may publish fees, and public registration confirms only explicitly configured free events.
- Allocate permanent member numbers in an account-row-locked database trigger, reusing them for repeat applications; restrict profile updates to name and phone to prevent number tampering.
- Registration requires no document uploads; Growth/Enterprise verification uses registration numbers in shared validation and the database trigger, while legacy certificate paths stay owner-checked.
- Restrict parcel-agent review to the has_role admin check and owner-independent insert-only public applications; keep approval messaging credentials server-side and persist outbound notifications and verified webhook events for delivery reconciliation.
- Render both existing agent page addresses through one shared registration form and store new parcel/cash applications in the existing reviewed application store; preserve historical money-agent records rather than guessing missing locations.
- Keep cash authorization separate from application review, require an approved cash application plus provider name/reference and reviewer audit fields, and reset authorization when approval is withdrawn; BNAK approval is not provider authorization.
- Loan applications use authenticated owner-scoped writes/read-back, shared browser/server validation and the existing private document bucket; a stable submission UUID prevents retry duplication and generates the permanent receipt reference.
- Internal operations use has_role-gated server functions and column-limited administrator grants; membership activation requires verified KYC plus a real externally evidenced payment record, never a simulated provider confirmation.
- Daraja uses server-only Paybill STK Push initiation, per-payment hashed callback/status tokens and a Daraja query before atomic paid finalization, so callback forgery and client-supplied fees cannot confirm payments.
- EAC KYC lives in its own eac_kyc_applications table and /member/eac route, paid through the shared Daraja helper with purpose 'eac'; keeps Kenya membership logic untouched.
- Biashara Monday lives in its own biashara_monday_* tables, private biashara-monday bucket and Daraja purpose 'monday'; materials are readable only via has_paid_monday_session, keeping it separate from membership/EAC packages.
- Google sign-in uses the generated Lovable helper from the button and a public /auth/callback; restore only validated same-origin registration targets after getUser confirms identity, preserving package/country without bypassing auth.
- Equal-price membership categories share the same rank in browser rules and membership_rank; this prevents zero-charge upgrades while keeping existing receipts and member numbers intact.
- Partner registrations live in partner_applications and pay via the shared Daraja helper with purpose 'partner'; finalize_mpesa_payment marks them paid only when the fee matches, and the poster is generated client-side from paid rows.
- Coordinators is a join package (membership_type 'coordinator'); finalize_mpesa_payment's join branch also sets coordinator status, so a direct join and the add-on stay consistent.
- Partner registration persists its chosen tier and form in localStorage and auth accepts ?partner= so Google/email sign-in returns to the same partner package.
- Use the shared draft-choice screen and pause autosave until an explicit decision; discard clears drafts only after pending saves, preserving applications and payments.

- Review partner_applications commissions via admin-audited RPC; payment never approves them.
- KAZI re-approval/edit history live in DB triggers and chat writes only via send_kazi_message; app code never sets listing status.
