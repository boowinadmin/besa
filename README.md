# BesaEscrow

Trust-first escrow marketplace for Albania and the diaspora: influencer campaigns, milestone projects and
shareable Escrow Links. Next.js (App Router) · TypeScript strict · Tailwind v4 · shadcn/ui · Supabase · Zod.
Read `CLAUDE.md` before changing code.

## Setup

1. Create a Supabase project. Apply `supabase/migrations` in order (`supabase db push`), then `supabase/seed.sql`
   for demo data (all demo users: password `BesaDemo2026!`, e.g. `admin@demo.besa`).
2. Copy `.env.example` to `.env.local` and fill in Supabase keys, the escrow bank account, `APP_SECRET` and `CRON_SECRET`.
3. `npm install && npm run dev`, then open `/sq` or `/en`.
4. On Vercel, `vercel.json` calls `/api/cron/auto-release` every 5 minutes with `Authorization: Bearer $CRON_SECRET`.

## Verification loop

| Command | What it checks |
| --- | --- |
| `npm test` | Fee engine, money math, state machines (with SQL parity), settlement, risk flags, reference codes, validation, sq/en parity |
| `npm run typecheck` | Route type generation, then `tsc --noEmit` |
| `npm run lint` | ESLint (Next + React hooks rules) |
| `npm run test:db` | Applies every migration + seed to a throwaway Postgres and runs `supabase/tests` (integrity, RLS, money flows). Needs `psql`/`createdb` and `PG*` env vars |
| `npm run build` | Production build |
| `npm run check:responsive` | Fails if any page scrolls sideways at 390 / 768 / 1440 px (`BASE_URL`, needs Playwright) |

## Layout

```
src/lib/fees.ts            12% new / 4% repeat / Escrow Link 2.5% (min €5), payer buyer|provider|split
src/lib/deal-state         deal + milestone state machines, live windows, auto-release timing
src/lib/payments           PaymentProvider, ManualBankTransferProvider (IPSA/SEPA), ESC-YYYY-XXXXXC codes
src/lib/settlement.ts      dispute split math
src/lib/risk               contact redaction, collusion flag rules
src/lib/validation         Zod schemas shared by forms and server actions
src/server                 auth guards, queries, services, server actions (all writes)
src/app/[lang]             pages: creators, deals/new, escrow-link/new, deal/[slug], deals/[id], dashboard, admin/*
supabase/migrations        tables, RLS, append-only triggers, transition + money-flow functions
supabase/tests             SQL tests run by scripts/test-db.sh
```

## Rules that the database enforces

- Every table has RLS. Clients never write money or status columns; server actions call `SECURITY DEFINER`
  functions (`create_deal`, `confirm_funding`, `pay_milestone`, `release_milestone`, `resolve_dispute`, ...) as service role.
- Status changes only through `transition_deal` / `transition_milestone`, which check the transition tables
  (mirrored in `src/lib/deal-state/transitions.ts`, a unit test catches drift).
- `ledger_entries`, `deal_events`, `deliverables`, `messages` and `audit_logs` are append-only.
  Ledger rows split `pass_through_amount` from `platform_fee_amount` and must balance per deal.
- Amounts are integer cents (`bigint`); milestone sums must equal the deal totals (deferred constraint triggers).
- Before a deal is funded, phone numbers and emails are masked in chat and contacts are hidden.
