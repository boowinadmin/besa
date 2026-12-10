-- Funding instructions (manual IPSA/SEPA in Phase 1), payouts, and the append-only ledger.

create type public.instruction_status as enum ('pending', 'receipt_uploaded', 'confirmed', 'expired', 'cancelled');

create table public.payment_instructions (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals (id) on delete restrict,
  provider text not null default 'manual_bank' check (provider in ('manual_bank')),
  rail text not null check (rail in ('IPSA', 'SEPA')),
  reference_code text not null unique check (reference_code ~ '^ESC-[0-9]{4}-[0-9A-HJKMNP-TV-Z]{6}$'),
  currency public.currency_code not null,
  amount_cents bigint not null check (amount_cents > 0),
  status public.instruction_status not null default 'pending',
  expires_at timestamptz not null,
  receipt_path text,
  receipt_uploaded_at timestamptz,
  bank_transaction_id text unique check (char_length(bank_transaction_id) <= 140),
  confirmed_by uuid references public.profiles (id),
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint instructions_rail_currency check ((currency = 'ALL' and rail = 'IPSA') or (currency = 'EUR' and rail = 'SEPA')),
  constraint instructions_confirmed_fields check ((status = 'confirmed') = (confirmed_at is not null and bank_transaction_id is not null)),
  constraint instructions_receipt_fields check ((receipt_path is null) = (receipt_uploaded_at is null))
);
create unique index payment_instructions_one_open on public.payment_instructions (deal_id)
  where status in ('pending', 'receipt_uploaded');
create trigger payment_instructions_updated before update on public.payment_instructions
  for each row execute function public.set_updated_at();

create function public.payment_instructions_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if row(new.deal_id, new.reference_code, new.currency, new.amount_cents, new.rail, new.provider)
     is distinct from row(old.deal_id, old.reference_code, old.currency, old.amount_cents, old.rail, old.provider) then
    raise exception 'payment instruction % terms are immutable', old.id using errcode = 'restrict_violation';
  end if;
  if old.status in ('confirmed', 'expired', 'cancelled') and new.status is distinct from old.status then
    raise exception 'payment instruction % is already %', old.id, old.status using errcode = 'restrict_violation';
  end if;
  return new;
end;
$$;
create trigger payment_instructions_guard before update on public.payment_instructions
  for each row execute function public.payment_instructions_guard();

alter table public.payment_instructions enable row level security;
create policy "instructions: parties and admins" on public.payment_instructions for select to authenticated
  using ((select public.is_deal_party(deal_id)) or (select public.is_admin()));
revoke insert, update, delete, truncate on public.payment_instructions from anon, authenticated;

create type public.payout_kind as enum ('release', 'refund', 'split_provider', 'split_buyer');
create type public.payout_status as enum ('pending', 'sent', 'failed');

create table public.payouts (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals (id) on delete restrict,
  milestone_id uuid references public.milestones (id) on delete restrict,
  recipient_id uuid not null references public.profiles (id),
  kind public.payout_kind not null,
  currency public.currency_code not null,
  amount_cents bigint not null check (amount_cents > 0),
  iban text check (iban ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$'),
  account_holder_name text,
  status public.payout_status not null default 'pending',
  bank_reference text check (char_length(bank_reference) <= 140),
  sent_at timestamptz,
  exported_at timestamptz,
  idempotency_key text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payouts_sent_fields check ((status = 'sent') = (sent_at is not null))
);
create index payouts_pending_idx on public.payouts (created_at) where status = 'pending';
create trigger payouts_updated before update on public.payouts for each row execute function public.set_updated_at();
alter table public.payouts enable row level security;
create policy "payouts: recipient and admins" on public.payouts for select to authenticated
  using (recipient_id = (select auth.uid()) or (select public.is_admin()));
revoke insert, update, delete, truncate on public.payouts from anon, authenticated;

create type public.ledger_entry_type as enum (
  'FUNDING_RECEIVED', 'RELEASE_TO_PROVIDER', 'REFUND_TO_BUYER', 'SPLIT_TO_PROVIDER', 'SPLIT_TO_BUYER', 'REVERSAL'
);
create type public.ledger_direction as enum ('in', 'out');

create table public.ledger_entries (
  id bigint generated always as identity primary key,
  deal_id uuid not null references public.deals (id) on delete restrict,
  milestone_id uuid references public.milestones (id) on delete restrict,
  payment_instruction_id uuid references public.payment_instructions (id) on delete restrict,
  payout_id uuid references public.payouts (id) on delete restrict,
  entry_type public.ledger_entry_type not null,
  direction public.ledger_direction not null,
  currency public.currency_code not null,
  pass_through_amount_cents bigint not null check (pass_through_amount_cents >= 0),
  platform_fee_amount_cents bigint not null check (platform_fee_amount_cents >= 0),
  idempotency_key text not null unique check (char_length(idempotency_key) between 8 and 200),
  reverses_entry_id bigint references public.ledger_entries (id) on delete restrict,
  memo text check (char_length(memo) <= 500),
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  constraint ledger_nonzero check (pass_through_amount_cents + platform_fee_amount_cents > 0),
  constraint ledger_direction_matches_type check (
    (entry_type = 'FUNDING_RECEIVED' and direction = 'in')
    or (entry_type in ('RELEASE_TO_PROVIDER', 'REFUND_TO_BUYER', 'SPLIT_TO_PROVIDER', 'SPLIT_TO_BUYER') and direction = 'out')
    or entry_type = 'REVERSAL'),
  constraint ledger_reversal_target check ((entry_type = 'REVERSAL') = (reverses_entry_id is not null))
);
create index ledger_entries_deal_idx on public.ledger_entries (deal_id, id);
create trigger ledger_append_only before update or delete on public.ledger_entries
  for each row execute function public.reject_mutation();
create trigger ledger_no_truncate before truncate on public.ledger_entries
  for each statement execute function public.reject_mutation();

-- Currency must match the deal, and a deal can never pay out more than it holds.
create function public.ledger_check_balance()
returns trigger language plpgsql set search_path = '' as $$
declare v_currency public.currency_code; v_held bigint;
begin
  select currency into v_currency from public.deals where id = new.deal_id for update;
  if v_currency is distinct from new.currency then
    raise exception 'ledger currency % does not match deal currency %', new.currency, v_currency
      using errcode = 'check_violation';
  end if;
  if new.direction = 'out' then
    select coalesce(sum(case when direction = 'in' then 1 else -1 end
                        * (pass_through_amount_cents + platform_fee_amount_cents)), 0)
      into v_held from public.ledger_entries where deal_id = new.deal_id;
    if v_held < new.pass_through_amount_cents + new.platform_fee_amount_cents then
      raise exception 'deal % holds % but entry moves %', new.deal_id, v_held,
        new.pass_through_amount_cents + new.platform_fee_amount_cents using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;
create trigger ledger_check_balance before insert on public.ledger_entries
  for each row execute function public.ledger_check_balance();

alter table public.ledger_entries enable row level security;
create policy "ledger: parties and admins" on public.ledger_entries for select to authenticated
  using ((select public.is_deal_party(deal_id)) or (select public.is_admin()));
revoke insert, update, delete, truncate on public.ledger_entries from anon, authenticated;
revoke update, delete, truncate on public.ledger_entries from service_role;
