# BesaEscrow

Trust-first escrow for Albania and the diaspora. Next.js (App Router) · TypeScript strict · Tailwind v4 · shadcn/ui · Supabase · Zod.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Local dev server (`/` redirects to `/sq` or `/en`) |
| `npm run typecheck` | Generates route types, then `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run build` | Production build |
| `npm test` | Unit tests (state machine, fee engine, money, payments, dictionaries) |
| `scripts/test-db.sh` | Applies every migration to a throwaway Postgres and runs `supabase/tests` |

Copy `.env.example` to `.env.local` and fill in Supabase and bank details.

## Layout

```
src/domain/money       integer minor-unit math, EUR/ALL formatting
src/domain/fees        fee schedule + pure fee engine
src/domain/escrow      states, strict transition table, state machine, auto-release
src/lib/payments       PaymentProvider interface, manual IPSA/SEPA provider, reference codes
src/lib/supabase       browser / server (RLS) / admin (service role, server-only) clients
src/lib/env            Zod-validated env (server secrets behind `server-only`)
src/lib/validation     Zod input schemas shared by client and server
src/i18n               sq/en dictionaries (typed, parity-tested)
supabase/migrations    timestamped SQL: tables, RLS, triggers, append-only ledger
```

## Money and ledger rules

- All amounts are `bigint` minor units in SQL and safe integers in TS. Fee math uses BigInt basis points.
- `escrows` enforces `buyer_total_minor = seller_payout_minor + platform_fee_minor`.
- `ledger_entries` is append-only for every role (trigger + revoked grants). Each row splits
  `pass_through_amount` from `platform_fee_amount`. Corrections are `REVERSAL` rows.
- A ledger `out` entry can never exceed what the escrow holds, and its currency must match.

## State machine

`DRAFT → AWAITING_FUNDING → FUNDED → IN_PROGRESS → DRAFT_SUBMITTED → DRAFT_APPROVED → DELIVERED_LIVE_WINDOW → RELEASED`,
with `DISPUTED` (admin resolves to `RELEASED`, `REFUNDED` or `SPLIT_SETTLED`) and `CANCELLED`.
The table lives in `src/domain/escrow/transitions.ts` and is mirrored in SQL (`escrow_transitions`);
a unit test fails if they drift. Status changes go through `public.transition_escrow`, service role only.
