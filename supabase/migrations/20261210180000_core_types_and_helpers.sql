-- Core enums and shared helpers for BesaEscrow.
-- Money is always bigint minor units (EUR cents / ALL qindarka). Never numeric/float.

create type public.currency_code as enum ('EUR', 'ALL');

create type public.escrow_kind as enum ('campaign', 'service', 'link');

create type public.escrow_status as enum (
  'DRAFT',
  'AWAITING_FUNDING',
  'FUNDED',
  'IN_PROGRESS',
  'DRAFT_SUBMITTED',
  'DRAFT_APPROVED',
  'DELIVERED_LIVE_WINDOW',
  'RELEASED',
  'DISPUTED',
  'REFUNDED',
  'SPLIT_SETTLED',
  'CANCELLED'
);

create type public.escrow_actor as enum ('buyer', 'seller', 'admin', 'system');

create type public.fee_payer as enum ('buyer', 'seller', 'split');

-- Keeps updated_at honest on mutable tables.
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Shared guard for append-only tables (ledger, events): blocks UPDATE/DELETE/TRUNCATE
-- for every role, including service_role.
create function public.reject_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% is append-only: % is not allowed', tg_table_name, tg_op
    using errcode = 'restrict_violation';
end;
$$;
