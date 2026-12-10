-- Escrow deals. Clients can read deals they are party to; every write goes
-- through trusted server code (service role) after Zod validation, the fee
-- engine and the state machine. RLS therefore has no client write policies.

create table public.escrows (
  id uuid primary key default gen_random_uuid(),
  kind public.escrow_kind not null,
  title text not null check (char_length(title) between 3 and 120),
  description text not null default '' check (char_length(description) <= 4000),
  created_by uuid not null references auth.users (id),
  buyer_id uuid references auth.users (id),
  seller_id uuid references auth.users (id),
  currency public.currency_code not null,
  amount_minor bigint not null check (amount_minor > 0),
  fee_payer public.fee_payer not null,
  platform_fee_minor bigint not null check (platform_fee_minor >= 0),
  buyer_total_minor bigint not null check (buyer_total_minor > 0),
  seller_payout_minor bigint not null check (seller_payout_minor > 0),
  status public.escrow_status not null default 'DRAFT',
  delivered_at timestamptz,
  auto_release_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint escrows_creator_is_party
    check (created_by = buyer_id or created_by = seller_id),
  constraint escrows_distinct_parties
    check (buyer_id is null or seller_id is null or buyer_id <> seller_id),
  -- Same split the ledger uses: what the buyer pays = pass-through + platform fee.
  constraint escrows_fee_invariant
    check (buyer_total_minor = seller_payout_minor + platform_fee_minor),
  -- Only a draft (e.g. an open Escrow Link) or a cancelled deal may lack a counterparty.
  constraint escrows_parties_required
    check (status in ('DRAFT', 'CANCELLED') or (buyer_id is not null and seller_id is not null)),
  constraint escrows_live_window_has_deadline
    check (status <> 'DELIVERED_LIVE_WINDOW' or auto_release_at is not null)
);

create index escrows_buyer_idx on public.escrows (buyer_id);
create index escrows_seller_idx on public.escrows (seller_id);
create index escrows_auto_release_idx on public.escrows (auto_release_at)
  where status = 'DELIVERED_LIVE_WINDOW';

create trigger escrows_set_updated_at
  before update on public.escrows
  for each row execute function public.set_updated_at();

-- Money terms and parties are frozen once the deal leaves DRAFT
-- (a counterparty may still be attached to an open link while in DRAFT).
create function public.escrows_freeze_terms()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status <> 'DRAFT' and (
       new.currency is distinct from old.currency
    or new.amount_minor is distinct from old.amount_minor
    or new.fee_payer is distinct from old.fee_payer
    or new.platform_fee_minor is distinct from old.platform_fee_minor
    or new.buyer_total_minor is distinct from old.buyer_total_minor
    or new.seller_payout_minor is distinct from old.seller_payout_minor
    or new.buyer_id is distinct from old.buyer_id
    or new.seller_id is distinct from old.seller_id
    or new.created_by is distinct from old.created_by
  ) then
    raise exception 'escrow % terms are frozen after DRAFT', old.id
      using errcode = 'restrict_violation';
  end if;
  return new;
end;
$$;

create trigger escrows_freeze_terms
  before update on public.escrows
  for each row execute function public.escrows_freeze_terms();

alter table public.escrows enable row level security;

create function public.is_escrow_party(p_escrow_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.escrows e
    where e.id = p_escrow_id
      and auth.uid() in (e.buyer_id, e.seller_id)
  );
$$;

revoke execute on function public.is_escrow_party(uuid) from public, anon;
grant execute on function public.is_escrow_party(uuid) to authenticated, service_role;

create policy "escrows: parties and admins read"
  on public.escrows for select to authenticated
  using ((select auth.uid()) in (buyer_id, seller_id) or (select public.is_admin()));

revoke insert, update, delete, truncate on public.escrows from anon, authenticated;
