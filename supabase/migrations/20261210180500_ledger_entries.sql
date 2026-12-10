-- Immutable money ledger. Every fund movement is one row that separates the
-- pass-through amount (the seller's/buyer's money we only hold) from the
-- platform fee (our revenue), which is what VAT/fiscalization reporting needs.
-- Corrections are new rows that reference the entry they reverse.

create type public.ledger_entry_type as enum (
  'FUNDING_RECEIVED',   -- in:  buyer transfer matched
  'RELEASE_TO_SELLER',  -- out: payout to seller; fee recognised as revenue
  'REFUND_TO_BUYER',    -- out: money returned to buyer
  'SPLIT_TO_SELLER',    -- out: seller share of a split settlement
  'SPLIT_TO_BUYER',     -- out: buyer share of a split settlement
  'REVERSAL'            -- in or out: correction of an earlier entry
);

create type public.ledger_direction as enum ('in', 'out');

create table public.ledger_entries (
  id bigint generated always as identity primary key,
  escrow_id uuid not null references public.escrows (id) on delete restrict,
  payment_intent_id uuid references public.payment_intents (id) on delete restrict,
  entry_type public.ledger_entry_type not null,
  direction public.ledger_direction not null,
  currency public.currency_code not null,
  pass_through_amount bigint not null check (pass_through_amount >= 0),
  platform_fee_amount bigint not null check (platform_fee_amount >= 0),
  provider text not null check (provider in ('manual_bank')),
  external_ref text check (char_length(external_ref) <= 140),
  idempotency_key text not null unique check (char_length(idempotency_key) between 8 and 200),
  reverses_entry_id bigint references public.ledger_entries (id) on delete restrict,
  memo text check (char_length(memo) <= 500),
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),

  constraint ledger_entries_nonzero check (pass_through_amount + platform_fee_amount > 0),
  constraint ledger_entries_direction_matches_type check (
    (entry_type = 'FUNDING_RECEIVED' and direction = 'in')
    or (entry_type in ('RELEASE_TO_SELLER', 'REFUND_TO_BUYER', 'SPLIT_TO_SELLER', 'SPLIT_TO_BUYER') and direction = 'out')
    or entry_type = 'REVERSAL'
  ),
  constraint ledger_entries_reversal_has_target
    check ((entry_type = 'REVERSAL') = (reverses_entry_id is not null))
);

create index ledger_entries_escrow_idx on public.ledger_entries (escrow_id, id);

-- Append-only for every role.
create trigger ledger_entries_append_only
  before update or delete on public.ledger_entries
  for each row execute function public.reject_mutation();
create trigger ledger_entries_no_truncate
  before truncate on public.ledger_entries
  for each statement execute function public.reject_mutation();

-- Currency must match the escrow, and an escrow can never pay out more than it holds.
create function public.ledger_entries_check_balance()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_currency public.currency_code;
  v_held bigint;
begin
  -- Lock the escrow row so concurrent payouts serialize.
  select currency into v_currency from public.escrows where id = new.escrow_id for update;
  if v_currency is distinct from new.currency then
    raise exception 'ledger currency % does not match escrow currency %', new.currency, v_currency
      using errcode = 'check_violation';
  end if;

  if new.direction = 'out' then
    select coalesce(sum(case when direction = 'in' then 1 else -1 end
                        * (pass_through_amount + platform_fee_amount)), 0)
      into v_held
      from public.ledger_entries where escrow_id = new.escrow_id;
    if v_held < new.pass_through_amount + new.platform_fee_amount then
      raise exception 'escrow % holds % but entry moves %', new.escrow_id, v_held,
        new.pass_through_amount + new.platform_fee_amount using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

create trigger ledger_entries_check_balance
  before insert on public.ledger_entries
  for each row execute function public.ledger_entries_check_balance();

alter table public.ledger_entries enable row level security;

create policy "ledger_entries: parties and admins read"
  on public.ledger_entries for select to authenticated
  using ((select public.is_escrow_party(escrow_id)) or (select public.is_admin()));

revoke insert, update, delete, truncate on public.ledger_entries from anon, authenticated;
revoke update, delete, truncate on public.ledger_entries from service_role;
