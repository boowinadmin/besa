-- Evidence chat, disputes, anti-collusion audit logs and flags.

create table public.messages (
  id bigint generated always as identity primary key,
  deal_id uuid not null references public.deals (id) on delete restrict,
  sender_id uuid not null references public.profiles (id),
  body text not null check (char_length(body) between 1 and 4000),
  body_redacted text not null check (char_length(body_redacted) <= 4000),
  attachment_path text,
  created_at timestamptz not null default now()
);
create index messages_deal_idx on public.messages (deal_id, id);
create trigger messages_append_only before update or delete on public.messages
  for each row execute function public.reject_mutation();
create trigger messages_no_truncate before truncate on public.messages
  for each statement execute function public.reject_mutation();
alter table public.messages enable row level security;
-- Raw bodies are admin-only; parties read through get_deal_messages().
create policy "messages: admins" on public.messages for select to authenticated using ((select public.is_admin()));
revoke insert, update, delete, truncate on public.messages from anon, authenticated;

-- Before FUNDED, parties see contact details masked; afterwards the original text.
create function public.get_deal_messages(p_deal_id uuid)
returns table (id bigint, sender_id uuid, body text, attachment_path text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.id, m.sender_id,
         case when d.status in ('DRAFT', 'AWAITING_FUNDING', 'CANCELLED') then m.body_redacted else m.body end,
         m.attachment_path, m.created_at
  from public.messages m join public.deals d on d.id = m.deal_id
  where m.deal_id = p_deal_id and (auth.uid() in (d.buyer_id, d.provider_id) or public.is_admin())
  order by m.id;
$$;
revoke execute on function public.get_deal_messages(uuid) from public, anon;
grant execute on function public.get_deal_messages(uuid) to authenticated, service_role;

create type public.dispute_status as enum ('open', 'resolved');
create type public.dispute_resolution as enum ('RELEASED', 'REFUNDED', 'SPLIT_SETTLED');

create table public.disputes (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals (id) on delete restrict,
  milestone_id uuid references public.milestones (id) on delete restrict,
  opened_by uuid not null references public.profiles (id),
  opened_by_role public.actor_role not null check (opened_by_role in ('buyer', 'provider')),
  reason text not null check (char_length(reason) between 10 and 4000),
  status public.dispute_status not null default 'open',
  resolution public.dispute_resolution,
  provider_amount_cents bigint check (provider_amount_cents >= 0),
  buyer_amount_cents bigint check (buyer_amount_cents >= 0),
  resolution_note text check (char_length(resolution_note) <= 4000),
  resolved_by uuid references public.profiles (id),
  opened_at timestamptz not null default now(),
  resolved_at timestamptz,
  constraint disputes_resolved_fields check (
    (status = 'open' and resolution is null and resolved_by is null and resolved_at is null)
    or (status = 'resolved' and resolution is not null and resolved_by is not null and resolved_at is not null)),
  constraint disputes_split_amounts check (
    (resolution = 'SPLIT_SETTLED') = (provider_amount_cents is not null and buyer_amount_cents is not null))
);
create unique index disputes_one_open_per_deal on public.disputes (deal_id) where status = 'open';

create function public.disputes_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.status = 'resolved' then
    raise exception 'dispute % is already resolved', old.id using errcode = 'restrict_violation';
  end if;
  if row(new.deal_id, new.milestone_id, new.opened_by, new.reason)
     is distinct from row(old.deal_id, old.milestone_id, old.opened_by, old.reason) then
    raise exception 'dispute % core fields are immutable', old.id using errcode = 'restrict_violation';
  end if;
  return new;
end;
$$;
create trigger disputes_guard before update on public.disputes for each row execute function public.disputes_guard();
alter table public.disputes enable row level security;
create policy "disputes: parties and admins" on public.disputes for select to authenticated
  using ((select public.is_deal_party(deal_id)) or (select public.is_admin()));
revoke insert, update, delete, truncate on public.disputes from anon, authenticated;

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id),
  deal_id uuid references public.deals (id) on delete restrict,
  action text not null check (action ~ '^[a-z_.]{3,60}$'),
  ip_hash text check (ip_hash ~ '^[0-9a-f]{64}$'),
  user_agent text check (char_length(user_agent) <= 400),
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_logs_deal_idx on public.audit_logs (deal_id, created_at);
create index audit_logs_ip_idx on public.audit_logs (ip_hash);
create trigger audit_logs_append_only before update or delete on public.audit_logs
  for each row execute function public.reject_mutation();
create trigger audit_logs_no_truncate before truncate on public.audit_logs
  for each statement execute function public.reject_mutation();
alter table public.audit_logs enable row level security;
create policy "audit_logs: admins" on public.audit_logs for select to authenticated using ((select public.is_admin()));
revoke insert, update, delete, truncate on public.audit_logs from anon, authenticated;

create type public.flag_kind as enum ('shared_ip', 'shared_iban', 'high_value_new_account');
create type public.flag_status as enum ('open', 'dismissed', 'confirmed');

create table public.deal_flags (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals (id) on delete restrict,
  kind public.flag_kind not null,
  details jsonb not null default '{}',
  status public.flag_status not null default 'open',
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (deal_id, kind)
);
alter table public.deal_flags enable row level security;
create policy "deal_flags: admins" on public.deal_flags for select to authenticated using ((select public.is_admin()));
revoke insert, update, delete, truncate on public.deal_flags from anon, authenticated;
