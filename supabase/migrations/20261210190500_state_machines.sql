-- Strict state machines. Seeds MUST mirror src/lib/deal-state/transitions.ts (unit test checks).

create table public.deal_transitions (
  from_status public.deal_status not null,
  to_status public.deal_status not null,
  actors public.actor_role[] not null check (cardinality(actors) > 0),
  primary key (from_status, to_status)
);
create table public.milestone_transitions (
  from_status public.milestone_status not null,
  to_status public.milestone_status not null,
  actors public.actor_role[] not null check (cardinality(actors) > 0),
  primary key (from_status, to_status)
);
alter table public.deal_transitions enable row level security;
alter table public.milestone_transitions enable row level security;
create policy "deal_transitions: read" on public.deal_transitions for select to authenticated using (true);
create policy "milestone_transitions: read" on public.milestone_transitions for select to authenticated using (true);
revoke insert, update, delete, truncate on public.deal_transitions, public.milestone_transitions from anon, authenticated;

insert into public.deal_transitions (from_status, to_status, actors) values
  ('DRAFT', 'AWAITING_FUNDING', '{buyer,provider}'),
  ('AWAITING_FUNDING', 'FUNDED', '{admin,system}'),
  ('FUNDED', 'IN_PROGRESS', '{provider,system}'),
  ('IN_PROGRESS', 'RELEASED', '{system}'),
  ('DRAFT', 'CANCELLED', '{buyer,provider}'),
  ('AWAITING_FUNDING', 'CANCELLED', '{buyer,provider,system}'),
  ('FUNDED', 'DISPUTED', '{buyer,provider}'),
  ('IN_PROGRESS', 'DISPUTED', '{buyer,provider}'),
  ('DISPUTED', 'IN_PROGRESS', '{admin}'),
  ('DISPUTED', 'RELEASED', '{admin}'),
  ('DISPUTED', 'REFUNDED', '{admin}'),
  ('DISPUTED', 'SPLIT_SETTLED', '{admin}');

insert into public.milestone_transitions (from_status, to_status, actors) values
  ('PENDING', 'IN_PROGRESS', '{provider,system}'),
  ('IN_PROGRESS', 'DRAFT_SUBMITTED', '{provider}'),
  ('DRAFT_SUBMITTED', 'DRAFT_APPROVED', '{buyer}'),
  ('DRAFT_SUBMITTED', 'REVISION_REQUESTED', '{buyer}'),
  ('REVISION_REQUESTED', 'DRAFT_SUBMITTED', '{provider}'),
  ('DRAFT_APPROVED', 'DELIVERED_LIVE_WINDOW', '{provider}'),
  ('DELIVERED_LIVE_WINDOW', 'RELEASED', '{buyer,system}'),
  ('IN_PROGRESS', 'DISPUTED', '{buyer,provider}'),
  ('DRAFT_SUBMITTED', 'DISPUTED', '{buyer,provider}'),
  ('REVISION_REQUESTED', 'DISPUTED', '{buyer,provider}'),
  ('DRAFT_APPROVED', 'DISPUTED', '{buyer,provider}'),
  ('DELIVERED_LIVE_WINDOW', 'DISPUTED', '{buyer,provider}'),
  ('DISPUTED', 'RELEASED', '{admin}'),
  ('DISPUTED', 'REFUNDED', '{admin}'),
  ('DISPUTED', 'SPLIT_SETTLED', '{admin}'),
  ('PENDING', 'CANCELLED', '{system}'),
  ('PENDING', 'REFUNDED', '{admin}');

create function public.guard_status_change()
returns trigger language plpgsql set search_path = '' as $$
declare v_ok boolean;
begin
  if new.status is not distinct from old.status then return new; end if;
  if tg_table_name = 'deals' then
    select exists (select 1 from public.deal_transitions t
                   where t.from_status = old.status and t.to_status = new.status) into v_ok;
  else
    select exists (select 1 from public.milestone_transitions t
                   where t.from_status::text = old.status::text and t.to_status::text = new.status::text) into v_ok;
  end if;
  if not v_ok then
    raise exception 'illegal % transition % -> %', tg_table_name, old.status, new.status using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger deals_guard_status before update of status on public.deals
  for each row execute function public.guard_status_change();
create trigger milestones_guard_status before update of status on public.milestones
  for each row execute function public.guard_status_change();

create table public.deal_events (
  id bigint generated always as identity primary key,
  deal_id uuid not null references public.deals (id) on delete restrict,
  milestone_id uuid references public.milestones (id) on delete restrict,
  from_status text not null,
  to_status text not null,
  actor_role public.actor_role not null,
  actor_id uuid references public.profiles (id),
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now()
);
create index deal_events_deal_idx on public.deal_events (deal_id, id);
create trigger deal_events_append_only before update or delete on public.deal_events
  for each row execute function public.reject_mutation();
create trigger deal_events_no_truncate before truncate on public.deal_events
  for each statement execute function public.reject_mutation();
alter table public.deal_events enable row level security;
create policy "deal_events: parties and admins" on public.deal_events for select to authenticated
  using ((select public.is_deal_party(deal_id)) or (select public.is_admin()));
revoke insert, update, delete, truncate on public.deal_events from anon, authenticated;

-- Checks that p_actor_id really holds p_role on the deal.
create function public.assert_actor(p_deal public.deals, p_role public.actor_role, p_actor_id uuid)
returns void language plpgsql stable set search_path = '' as $$
begin
  if (p_role = 'buyer' and p_actor_id is distinct from p_deal.buyer_id)
     or (p_role = 'provider' and p_actor_id is distinct from p_deal.provider_id)
     or (p_role = 'admin' and not exists (select 1 from public.admin_users a where a.user_id = p_actor_id))
     or (p_role = 'system' and p_actor_id is not null) then
    raise exception 'actor % does not hold role % on deal %', p_actor_id, p_role, p_deal.id
      using errcode = 'insufficient_privilege';
  end if;
end;
$$;
