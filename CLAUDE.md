# BesaEscrow — rules for every change

Albanian influencer + digital-services escrow marketplace. Phase 1 MVP.
Stack (locked): Next.js 16 App Router, TypeScript strict, Tailwind v4, shadcn/ui, Supabase (Postgres, Auth, Storage, RLS), Zod.

## Non-negotiables
1. **RLS on every table.** Clients write only their own profile data and chat messages. Money, status, verification and scores are written only by server code using the service role (`src/lib/supabase/admin.ts`, `server-only`). Never import secrets into client components.
2. **Migrations** are timestamped SQL files in `supabase/migrations/`. Never edit a migration that has been applied to a shared database; add a new one.
3. **Money is integer cents** (`bigint` in SQL, safe integers in TS). No floats, no `numeric` for balances. Every fund movement is a row in the append-only `ledger_entries`, with `pass_through_amount_cents` separated from `platform_fee_amount_cents`.
4. **Pure logic** (fees, state machines, risk rules, redaction) lives in `src/lib/{fees.ts,deal-state,risk,money}` with no DB/React imports and has unit tests.
5. **State machines are strict.** TS tables in `src/lib/deal-state/` are mirrored in SQL (`deal_transitions`, `milestone_transitions`); a unit test fails if they drift.
6. **Zod validates every input** on the server (server actions/route handlers), and forms reuse the same schemas.
7. **Files stay focused, under ~200 lines.** Queries in `src/server/queries`, actions in `src/server/actions`, multi-step money flows in `src/server/services`.
8. **Responsive:** every page must work at 390px, 768px and 1440px.
9. **Bilingual:** every user-facing string lives in `src/i18n/dictionaries/{sq,en}.ts` (`sq` is the default).

## Verification loop (run after every milestone, fix everything)
```
npm run typecheck && npm run lint && npm test && scripts/test-db.sh && npm run build
npm run check:responsive   # needs a running build: npm start -p 3123
```
`scripts/test-db.sh` needs a local Postgres (PGHOST/PGPORT/PGUSER). With the Supabase CLI: `supabase db reset && supabase test db`.

## Product constants (agreed 2026-12-10)
- Fees: new marketplace deal 12% buyer / 0% provider; repeat pair (≥1 RELEASED deal) 4% / 0%; escrow link 2.5% min €5 (500 L), payer buyer | provider | split.
- Live window: 24h Stories, 48h Feed, 24h other formats. Service review window 24h. Payment deadline 48h.
- Funding is for the whole deal; milestones release separately. Only RELEASED deals count as repeat.
- Full refund returns the fee; split keeps the fee on the provider share only.

## Phase 2 upgrade rules (Milestones 7-11, from Aurel 2026-12-10)
1. **Backward compatible.** Never drop or break Phase 1 deals or `ManualBankTransferProvider`. Several `PaymentProvider` adapters can be active at once, selected by feature flag or funding method: `bank_manual`, `emi_checkout`, `emi_bank_link`.
2. **Idempotent webhooks.** Verify the signature on the raw request body. Store `provider_event_id` in `webhook_events` (UNIQUE). Apply state transitions inside one idempotent DB transaction.
3. **Tokens encrypted at rest.** Instagram/TikTok OAuth access and refresh tokens use AES-256-GCM (`OAUTH_TOKEN_ENCRYPTION_KEY`) or Supabase Vault, server-side only. Tokens never reach client components.
4. **Workspace isolation.** Agency workspace tables use RLS via `is_workspace_member(workspace_id, required_roles)`. Workspace A can never read or change Workspace B's deals, invoices or drafts.
5. **Fee label.** Platform charges are always "Escrow & Platform Service Fee" (sq equivalent), never a card or payment-method surcharge.
6. **Risk holds before payouts.** No payout runs while the deal has an unresolved `HIGH` risk flag or `payout_eligible_at > now()` (card-funding hold).
