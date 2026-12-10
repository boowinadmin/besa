-- Atomic status change + audit event. Service role only; the server runs the
-- TS state machine first, the database re-checks edges and actor roles here.

create function public.transition_deal(
  p_deal_id uuid, p_to public.deal_status, p_role public.actor_role, p_actor_id uuid, p_note text default null
) returns public.deals language plpgsql security definer set search_path = '' as $$
declare v_deal public.deals; v_from public.deal_status; v_actors public.actor_role[];
begin
  select * into v_deal from public.deals where id = p_deal_id for update;
  if not found then raise exception 'deal % not found', p_deal_id using errcode = 'no_data_found'; end if;
  v_from := v_deal.status;
  select actors into v_actors from public.deal_transitions where from_status = v_from and to_status = p_to;
  if v_actors is null then
    raise exception 'illegal deal transition % -> %', v_from, p_to using errcode = 'check_violation';
  end if;
  if not (p_role = any (v_actors)) then
    raise exception '% may not move deal % -> %', p_role, v_from, p_to using errcode = 'insufficient_privilege';
  end if;
  perform public.assert_actor(v_deal, p_role, p_actor_id);

  update public.deals set status = p_to,
    funded_at = case when p_to = 'FUNDED' then now() else funded_at end,
    closed_at = case when p_to in ('RELEASED', 'REFUNDED', 'SPLIT_SETTLED', 'CANCELLED') then now() else closed_at end
  where id = p_deal_id returning * into v_deal;

  insert into public.deal_events (deal_id, from_status, to_status, actor_role, actor_id, note)
  values (p_deal_id, v_from, p_to, p_role, p_actor_id, p_note);
  return v_deal;
end;
$$;

create function public.transition_milestone(
  p_milestone_id uuid, p_to public.milestone_status, p_role public.actor_role, p_actor_id uuid,
  p_note text default null, p_auto_release_at timestamptz default null, p_live_url text default null
) returns public.milestones language plpgsql security definer set search_path = '' as $$
declare
  v_m public.milestones; v_deal public.deals; v_from public.milestone_status; v_actors public.actor_role[];
begin
  select * into v_m from public.milestones where id = p_milestone_id for update;
  if not found then raise exception 'milestone % not found', p_milestone_id using errcode = 'no_data_found'; end if;
  select * into v_deal from public.deals where id = v_m.deal_id for update;
  v_from := v_m.status;

  select actors into v_actors from public.milestone_transitions where from_status = v_from and to_status = p_to;
  if v_actors is null then
    raise exception 'illegal milestone transition % -> %', v_from, p_to using errcode = 'check_violation';
  end if;
  if not (p_role = any (v_actors)) then
    raise exception '% may not move milestone % -> %', p_role, v_from, p_to using errcode = 'insufficient_privilege';
  end if;
  perform public.assert_actor(v_deal, p_role, p_actor_id);

  -- Work only happens on funded deals; a disputed deal freezes everything but admin resolution.
  if p_role <> 'admin' and v_deal.status not in ('FUNDED', 'IN_PROGRESS') then
    raise exception 'deal % is %, milestone changes are frozen', v_deal.id, v_deal.status
      using errcode = 'check_violation';
  end if;
  if p_to = 'REVISION_REQUESTED' and v_m.revision_count >= v_m.revision_cap then
    raise exception 'revision cap of % reached', v_m.revision_cap using errcode = 'check_violation';
  end if;
  if p_to = 'DELIVERED_LIVE_WINDOW' and p_auto_release_at is null then
    raise exception 'auto_release_at is required for the live window' using errcode = 'not_null_violation';
  end if;

  update public.milestones set status = p_to,
    revision_count = revision_count + (case when p_to = 'REVISION_REQUESTED' then 1 else 0 end),
    delivered_at = case when p_to = 'DELIVERED_LIVE_WINDOW' then now() else delivered_at end,
    auto_release_at = case when p_to = 'DELIVERED_LIVE_WINDOW' then p_auto_release_at else auto_release_at end,
    live_url = coalesce(p_live_url, live_url),
    released_at = case when p_to = 'RELEASED' then now() else released_at end
  where id = p_milestone_id returning * into v_m;

  insert into public.deal_events (deal_id, milestone_id, from_status, to_status, actor_role, actor_id, note)
  values (v_deal.id, p_milestone_id, v_from, p_to, p_role, p_actor_id, p_note);
  return v_m;
end;
$$;

revoke execute on function public.transition_deal(uuid, public.deal_status, public.actor_role, uuid, text)
  from public, anon, authenticated;
revoke execute on function public.transition_milestone(uuid, public.milestone_status, public.actor_role, uuid, text, timestamptz, text)
  from public, anon, authenticated;
revoke execute on function public.assert_actor(public.deals, public.actor_role, uuid) from public, anon, authenticated;
grant execute on function public.transition_deal(uuid, public.deal_status, public.actor_role, uuid, text) to service_role;
grant execute on function public.transition_milestone(uuid, public.milestone_status, public.actor_role, uuid, text, timestamptz, text)
  to service_role;

-- Public read of an open escrow link: locked terms only, no party ids.
create function public.get_escrow_link(p_slug text)
returns table (
  slug text, title text, summary text, currency public.currency_code, fee_payer public.fee_payer,
  subtotal_cents bigint, platform_fee_cents bigint, total_buyer_payable_cents bigint,
  provider_net_payout_cents bigint, deadline_at timestamptz, status public.deal_status,
  provider_slug text, provider_name text, provider_verified boolean
) language sql stable security definer set search_path = '' as $$
  select d.slug, d.title, d.summary, d.currency, d.fee_payer, d.subtotal_cents, d.platform_fee_cents,
         d.total_buyer_payable_cents, d.provider_net_payout_cents, d.deadline_at, d.status,
         pp.slug, p.display_name, coalesce(pp.is_verified, false)
  from public.deals d
  join public.profiles p on p.id = d.provider_id
  left join public.provider_profiles pp on pp.user_id = d.provider_id
  where d.slug = p_slug and d.kind = 'escrow_link' and d.terms_locked_at is not null;
$$;
revoke execute on function public.get_escrow_link(text) from public;
grant execute on function public.get_escrow_link(text) to anon, authenticated, service_role;
