-- Deals (money is held per deal) and milestones (work moves per milestone).
-- Clients read; all writes go through server code with the service role.

create table public.deals (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]{10}$'),
  kind public.deal_kind not null,
  buyer_id uuid references public.profiles (id),
  provider_id uuid not null references public.profiles (id),
  package_id uuid references public.service_packages (id) on delete set null,
  created_by uuid not null references public.profiles (id),
  title text not null check (char_length(title) between 3 and 120),
  summary text not null default '' check (char_length(summary) <= 4000),
  currency public.currency_code not null,
  fee_rule public.fee_rule not null,
  fee_payer public.fee_payer not null default 'buyer',
  subtotal_cents bigint not null check (subtotal_cents > 0),
  platform_fee_cents bigint not null check (platform_fee_cents >= 0),
  buyer_fee_cents bigint not null check (buyer_fee_cents >= 0),
  provider_fee_cents bigint not null check (provider_fee_cents >= 0),
  total_buyer_payable_cents bigint not null check (total_buyer_payable_cents > 0),
  provider_net_payout_cents bigint not null check (provider_net_payout_cents > 0),
  status public.deal_status not null default 'DRAFT',
  deadline_at timestamptz,
  terms_locked_at timestamptz,
  terms_hash text check (terms_hash ~ '^[0-9a-f]{64}$'),
  payment_due_at timestamptz,
  funded_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint deals_fee_invariant check (total_buyer_payable_cents = provider_net_payout_cents + platform_fee_cents),
  constraint deals_fee_split check (platform_fee_cents = buyer_fee_cents + provider_fee_cents),
  constraint deals_total_is_subtotal_plus_buyer_fee check (total_buyer_payable_cents = subtotal_cents + buyer_fee_cents),
  constraint deals_rule_matches_kind check ((kind = 'escrow_link') = (fee_rule = 'escrow_link')),
  constraint deals_marketplace_buyer_pays check (fee_rule = 'escrow_link' or fee_payer = 'buyer'),
  constraint deals_creator_is_party check (created_by = provider_id or created_by = buyer_id),
  constraint deals_distinct_parties check (buyer_id is null or buyer_id <> provider_id),
  constraint deals_buyer_required check (status in ('DRAFT', 'CANCELLED') or buyer_id is not null),
  constraint deals_locked_has_hash check ((terms_locked_at is null) = (terms_hash is null)),
  constraint deals_funding_needs_lock check (status in ('DRAFT', 'CANCELLED') or terms_locked_at is not null)
);
create index deals_buyer_idx on public.deals (buyer_id, created_at desc);
create index deals_provider_idx on public.deals (provider_id, created_at desc);
create index deals_payment_due_idx on public.deals (payment_due_at) where status = 'AWAITING_FUNDING';
create trigger deals_updated before update on public.deals for each row execute function public.set_updated_at();

-- Locked terms never change. A buyer can be attached once (claiming an escrow link).
create function public.deals_freeze_terms()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.terms_locked_at is not null and (
       row(new.kind, new.provider_id, new.package_id, new.created_by, new.title, new.summary, new.currency,
           new.fee_rule, new.fee_payer, new.subtotal_cents, new.platform_fee_cents, new.buyer_fee_cents,
           new.provider_fee_cents, new.total_buyer_payable_cents, new.provider_net_payout_cents,
           new.deadline_at, new.terms_locked_at, new.terms_hash, new.slug)
       is distinct from
       row(old.kind, old.provider_id, old.package_id, old.created_by, old.title, old.summary, old.currency,
           old.fee_rule, old.fee_payer, old.subtotal_cents, old.platform_fee_cents, old.buyer_fee_cents,
           old.provider_fee_cents, old.total_buyer_payable_cents, old.provider_net_payout_cents,
           old.deadline_at, old.terms_locked_at, old.terms_hash, old.slug)
       or (old.buyer_id is not null and new.buyer_id is distinct from old.buyer_id)
  ) then
    raise exception 'deal % terms are locked', old.id using errcode = 'restrict_violation';
  end if;
  return new;
end;
$$;
create trigger deals_freeze_terms before update on public.deals
  for each row execute function public.deals_freeze_terms();

create function public.is_deal_party(p_deal_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.deals d where d.id = p_deal_id and auth.uid() in (d.buyer_id, d.provider_id));
$$;
revoke execute on function public.is_deal_party(uuid) from public, anon;
grant execute on function public.is_deal_party(uuid) to authenticated, service_role;

alter table public.deals enable row level security;
create policy "deals: parties and admins" on public.deals for select to authenticated
  using ((select auth.uid()) in (buyer_id, provider_id) or (select public.is_admin()));
revoke insert, update, delete, truncate on public.deals from anon, authenticated;

create table public.campaign_briefs (
  deal_id uuid primary key references public.deals (id) on delete cascade,
  platform public.social_platform not null,
  format jsonb not null check (jsonb_typeof(format) = 'array' and jsonb_array_length(format) between 1 and 10),
  required_tags text[] not null default '{}',
  required_links text[] not null default '{}',
  posting_deadline timestamptz not null,
  draft_approval_required boolean not null default true,
  live_window_hours smallint not null check (live_window_hours in (24, 48))
);
alter table public.campaign_briefs enable row level security;
create policy "briefs: parties and admins" on public.campaign_briefs for select to authenticated
  using ((select public.is_deal_party(deal_id)) or (select public.is_admin()));
revoke insert, update, delete, truncate on public.campaign_briefs from anon, authenticated;

create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals (id) on delete cascade,
  position smallint not null check (position between 1 and 10),
  title text not null check (char_length(title) between 2 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  amount_cents bigint not null check (amount_cents > 0),
  provider_net_cents bigint not null check (provider_net_cents >= 0),
  platform_fee_cents bigint not null check (platform_fee_cents >= 0),
  status public.milestone_status not null default 'PENDING',
  revision_count smallint not null default 0,
  revision_cap smallint not null default 1 check (revision_cap between 0 and 10),
  review_window_hours smallint not null default 24 check (review_window_hours between 1 and 168),
  due_at timestamptz,
  live_url text check (live_url ~ '^https://'),
  delivered_at timestamptz,
  auto_release_at timestamptz,
  released_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (deal_id, position),
  constraint milestones_revisions check (revision_count between 0 and revision_cap),
  constraint milestones_net_le_amount check (provider_net_cents <= amount_cents),
  constraint milestones_live_has_deadline check (status <> 'DELIVERED_LIVE_WINDOW' or auto_release_at is not null)
);
create index milestones_auto_release_idx on public.milestones (auto_release_at) where status = 'DELIVERED_LIVE_WINDOW';
create trigger milestones_updated before update on public.milestones for each row execute function public.set_updated_at();

-- Milestones must add up to the deal exactly (checked at commit).
create function public.check_milestone_sums()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_deal uuid;
  v_sub bigint; v_net bigint; v_fee bigint; v_sum bigint; v_sum_net bigint; v_sum_fee bigint;
begin
  if tg_table_name = 'deals' then
    v_deal := new.id;
  elsif tg_op = 'DELETE' then
    v_deal := old.deal_id;
  else
    v_deal := new.deal_id;
  end if;
  select subtotal_cents, provider_net_payout_cents, platform_fee_cents into v_sub, v_net, v_fee
    from public.deals where id = v_deal;
  if not found then return null; end if;
  select coalesce(sum(amount_cents), 0), coalesce(sum(provider_net_cents), 0), coalesce(sum(platform_fee_cents), 0)
    into v_sum, v_sum_net, v_sum_fee from public.milestones where deal_id = v_deal;
  if v_sum <> v_sub or v_sum_net <> v_net or v_sum_fee <> v_fee then
    raise exception 'milestones of deal % sum to %/%/% but deal is %/%/%', v_deal, v_sum, v_sum_net, v_sum_fee, v_sub, v_net, v_fee
      using errcode = 'check_violation';
  end if;
  return null;
end;
$$;
create constraint trigger milestones_sum after insert or update or delete on public.milestones
  deferrable initially deferred for each row execute function public.check_milestone_sums();
create constraint trigger deals_milestone_sum after insert on public.deals
  deferrable initially deferred for each row execute function public.check_milestone_sums();

alter table public.milestones enable row level security;
create policy "milestones: parties and admins" on public.milestones for select to authenticated
  using ((select public.is_deal_party(deal_id)) or (select public.is_admin()));
revoke insert, update, delete, truncate on public.milestones from anon, authenticated;

create table public.deliverables (
  id uuid primary key default gen_random_uuid(),
  milestone_id uuid not null references public.milestones (id) on delete restrict,
  kind text not null check (kind in ('draft', 'final', 'live_proof')),
  version smallint not null check (version >= 1),
  storage_path text,
  live_url text check (live_url ~ '^https://'),
  note text check (char_length(note) <= 2000),
  uploaded_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  unique (milestone_id, kind, version),
  constraint deliverables_has_content check (storage_path is not null or live_url is not null)
);
create trigger deliverables_append_only before update or delete on public.deliverables
  for each row execute function public.reject_mutation();
alter table public.deliverables enable row level security;
create policy "deliverables: parties and admins" on public.deliverables for select to authenticated
  using (exists (select 1 from public.milestones m where m.id = milestone_id
                 and ((select public.is_deal_party(m.deal_id)) or (select public.is_admin()))));
revoke insert, update, delete, truncate on public.deliverables from anon, authenticated;

-- Contacts become visible to a counterparty only once a shared deal is funded.
create policy "profile_contacts: self, admin, funded counterparty" on public.profile_contacts
  for select to authenticated
  using (
    user_id = (select auth.uid()) or (select public.is_admin())
    or exists (
      select 1 from public.deals d
      where d.status in ('FUNDED', 'IN_PROGRESS', 'RELEASED', 'DISPUTED', 'REFUNDED', 'SPLIT_SETTLED')
        and ((d.buyer_id = (select auth.uid()) and d.provider_id = user_id)
          or (d.provider_id = (select auth.uid()) and d.buyer_id = user_id))
    )
  );

-- Display names are public for providers and for parties on a shared deal; everything else stays private.
create function public.public_display_names(p_ids uuid[])
returns table (id uuid, display_name text) language sql stable security definer set search_path = '' as $$
  select p.id, p.display_name from public.profiles p
  where p.id = any (p_ids) and (
    p.role = 'provider' or p.id = auth.uid() or public.is_admin()
    or exists (select 1 from public.deals d where auth.uid() in (d.buyer_id, d.provider_id)
               and p.id in (d.buyer_id, d.provider_id))
  );
$$;
revoke execute on function public.public_display_names(uuid[]) from public;
grant execute on function public.public_display_names(uuid[]) to anon, authenticated, service_role;
