-- Funding requests issued to buyers. Phase 1: manual bank transfer quoting a
-- unique reference code (IPSA for ALL, SEPA for EUR). The provider column lets
-- a licensed PSP/EMI be added later without a schema rewrite.

create type public.payment_intent_status as enum ('pending', 'matched', 'expired', 'cancelled');

create table public.payment_intents (
  id uuid primary key default gen_random_uuid(),
  escrow_id uuid not null references public.escrows (id) on delete restrict,
  provider text not null check (provider in ('manual_bank')),
  rail text not null check (rail in ('IPSA', 'SEPA')),
  reference_code text not null unique
    check (reference_code ~ '^BESA-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$'),
  currency public.currency_code not null,
  amount_minor bigint not null check (amount_minor > 0),
  status public.payment_intent_status not null default 'pending',
  expires_at timestamptz not null,
  bank_transaction_id text unique check (char_length(bank_transaction_id) <= 140),
  matched_at timestamptz,
  matched_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint payment_intents_rail_matches_currency
    check ((currency = 'ALL' and rail = 'IPSA') or (currency = 'EUR' and rail = 'SEPA')),
  constraint payment_intents_matched_fields
    check ((status = 'matched') = (matched_at is not null and bank_transaction_id is not null))
);

-- At most one open funding request per escrow.
create unique index payment_intents_one_pending_per_escrow
  on public.payment_intents (escrow_id) where status = 'pending';

create trigger payment_intents_set_updated_at
  before update on public.payment_intents
  for each row execute function public.set_updated_at();

-- Amount, currency and reference never change after issue; a matched intent is final.
create function public.payment_intents_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.escrow_id <> old.escrow_id or new.reference_code <> old.reference_code
     or new.currency <> old.currency or new.amount_minor <> old.amount_minor
     or new.provider <> old.provider or new.rail <> old.rail then
    raise exception 'payment intent % terms are immutable', old.id using errcode = 'restrict_violation';
  end if;
  if old.status <> 'pending' and new.status is distinct from old.status then
    raise exception 'payment intent % is already %', old.id, old.status using errcode = 'restrict_violation';
  end if;
  return new;
end;
$$;

create trigger payment_intents_guard
  before update on public.payment_intents
  for each row execute function public.payment_intents_guard();

alter table public.payment_intents enable row level security;

create policy "payment_intents: parties and admins read"
  on public.payment_intents for select to authenticated
  using ((select public.is_escrow_party(escrow_id)) or (select public.is_admin()));

revoke insert, update, delete, truncate on public.payment_intents from anon, authenticated;
