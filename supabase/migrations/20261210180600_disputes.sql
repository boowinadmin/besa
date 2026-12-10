-- Disputes freeze auto-release (the escrow leaves DELIVERED_LIVE_WINDOW) and
-- are resolved by an admin to RELEASED, REFUNDED or SPLIT_SETTLED.

create type public.dispute_status as enum ('open', 'resolved');
create type public.dispute_resolution as enum ('RELEASED', 'REFUNDED', 'SPLIT_SETTLED');

create table public.disputes (
  id uuid primary key default gen_random_uuid(),
  escrow_id uuid not null references public.escrows (id) on delete restrict,
  opened_by uuid not null references auth.users (id),
  opened_by_role public.escrow_actor not null check (opened_by_role in ('buyer', 'seller')),
  reason text not null check (char_length(reason) between 10 and 4000),
  status public.dispute_status not null default 'open',
  resolution public.dispute_resolution,
  seller_amount_minor bigint check (seller_amount_minor >= 0),
  buyer_amount_minor bigint check (buyer_amount_minor >= 0),
  resolution_note text check (char_length(resolution_note) <= 4000),
  resolved_by uuid references auth.users (id),
  opened_at timestamptz not null default now(),
  resolved_at timestamptz,

  constraint disputes_resolved_fields check (
    (status = 'open' and resolution is null and resolved_by is null and resolved_at is null)
    or (status = 'resolved' and resolution is not null and resolved_by is not null and resolved_at is not null)
  ),
  constraint disputes_split_amounts check (
    (resolution = 'SPLIT_SETTLED') = (seller_amount_minor is not null and buyer_amount_minor is not null)
  )
);

create unique index disputes_one_open_per_escrow
  on public.disputes (escrow_id) where status = 'open';

create function public.disputes_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'resolved' then
    raise exception 'dispute % is already resolved', old.id using errcode = 'restrict_violation';
  end if;
  if new.escrow_id <> old.escrow_id or new.opened_by <> old.opened_by or new.reason <> old.reason then
    raise exception 'dispute % core fields are immutable', old.id using errcode = 'restrict_violation';
  end if;
  return new;
end;
$$;

create trigger disputes_guard
  before update on public.disputes
  for each row execute function public.disputes_guard();

alter table public.disputes enable row level security;

create policy "disputes: parties and admins read"
  on public.disputes for select to authenticated
  using ((select public.is_escrow_party(escrow_id)) or (select public.is_admin()));

revoke insert, update, delete, truncate on public.disputes from anon, authenticated;
