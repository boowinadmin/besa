-- Strict escrow state machine, enforced in the database as a second line of
-- defence. MUST mirror src/domain/escrow/transitions.ts (a unit test checks it).

create table public.escrow_transitions (
  from_status public.escrow_status not null,
  to_status public.escrow_status not null,
  actors public.escrow_actor[] not null check (cardinality(actors) > 0),
  primary key (from_status, to_status)
);

alter table public.escrow_transitions enable row level security;

create policy "escrow_transitions: readable by signed-in users"
  on public.escrow_transitions for select to authenticated
  using (true);

revoke insert, update, delete, truncate on public.escrow_transitions from anon, authenticated;

insert into public.escrow_transitions (from_status, to_status, actors) values
  ('DRAFT', 'AWAITING_FUNDING', '{buyer,seller}'),
  ('AWAITING_FUNDING', 'FUNDED', '{system,admin}'),
  ('FUNDED', 'IN_PROGRESS', '{seller}'),
  ('IN_PROGRESS', 'DRAFT_SUBMITTED', '{seller}'),
  ('DRAFT_SUBMITTED', 'DRAFT_APPROVED', '{buyer}'),
  ('DRAFT_APPROVED', 'DELIVERED_LIVE_WINDOW', '{seller}'),
  ('DELIVERED_LIVE_WINDOW', 'RELEASED', '{buyer,system}'),
  ('DRAFT', 'CANCELLED', '{buyer,seller}'),
  ('AWAITING_FUNDING', 'CANCELLED', '{buyer,seller,system}'),
  ('FUNDED', 'DISPUTED', '{buyer,seller}'),
  ('IN_PROGRESS', 'DISPUTED', '{buyer,seller}'),
  ('DRAFT_SUBMITTED', 'DISPUTED', '{buyer,seller}'),
  ('DRAFT_APPROVED', 'DISPUTED', '{buyer,seller}'),
  ('DELIVERED_LIVE_WINDOW', 'DISPUTED', '{buyer,seller}'),
  ('DISPUTED', 'RELEASED', '{admin}'),
  ('DISPUTED', 'REFUNDED', '{admin}'),
  ('DISPUTED', 'SPLIT_SETTLED', '{admin}');

-- Any status change on escrows must be a listed edge, whoever performs it.
create function public.escrows_guard_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status and not exists (
    select 1 from public.escrow_transitions t
    where t.from_status = old.status and t.to_status = new.status
  ) then
    raise exception 'illegal escrow transition % -> %', old.status, new.status
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger escrows_guard_status
  before update of status on public.escrows
  for each row execute function public.escrows_guard_status();

-- Append-only audit trail of every status change.
create table public.escrow_events (
  id bigint generated always as identity primary key,
  escrow_id uuid not null references public.escrows (id) on delete restrict,
  from_status public.escrow_status not null,
  to_status public.escrow_status not null,
  actor_role public.escrow_actor not null,
  actor_id uuid references auth.users (id),
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now()
);

create index escrow_events_escrow_idx on public.escrow_events (escrow_id, created_at);

create trigger escrow_events_append_only
  before update or delete on public.escrow_events
  for each row execute function public.reject_mutation();
create trigger escrow_events_no_truncate
  before truncate on public.escrow_events
  for each statement execute function public.reject_mutation();

alter table public.escrow_events enable row level security;

create policy "escrow_events: parties and admins read"
  on public.escrow_events for select to authenticated
  using ((select public.is_escrow_party(escrow_id)) or (select public.is_admin()));

revoke insert, update, delete, truncate on public.escrow_events from anon, authenticated;
