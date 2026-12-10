-- Admin dispute resolution. Amounts for SPLIT_SETTLED are computed in TS
-- (src/lib/settlement.ts) and re-checked by the ledger balance trigger.

create function public.resolve_dispute(
  p_dispute_id uuid, p_resolution public.dispute_resolution, p_admin uuid,
  p_provider_amount bigint default null, p_fee_kept bigint default null, p_note text default null
) returns public.deals language plpgsql security definer set search_path = '' as $$
declare
  v_x public.disputes; v_d public.deals; v_m public.milestones; v_refund bigint := 0; v_rest bigint;
begin
  select * into v_x from public.disputes where id = p_dispute_id for update;
  if not found or v_x.status <> 'open' then
    raise exception 'dispute % is not open', p_dispute_id using errcode = 'check_violation';
  end if;
  select * into v_m from public.milestones where id = v_x.milestone_id for update;

  if p_resolution = 'RELEASED' then
    v_m := public.transition_milestone(v_m.id, 'RELEASED', 'admin', p_admin, p_note);
    perform public.pay_milestone(v_m, p_admin, v_m.provider_net_cents, v_m.platform_fee_cents, 'release');
  elsif p_resolution = 'REFUNDED' then
    perform public.transition_milestone(v_m.id, 'REFUNDED', 'admin', p_admin, p_note);
    v_refund := v_m.provider_net_cents + v_m.platform_fee_cents;
  else
    if p_provider_amount is null or p_fee_kept is null or p_provider_amount + p_fee_kept > v_m.provider_net_cents + v_m.platform_fee_cents then
      raise exception 'invalid split amounts' using errcode = 'check_violation';
    end if;
    perform public.transition_milestone(v_m.id, 'SPLIT_SETTLED', 'admin', p_admin, p_note);
    perform public.pay_milestone(v_m, p_admin, p_provider_amount, p_fee_kept, 'split_provider');
    v_refund := v_m.provider_net_cents + v_m.platform_fee_cents - p_provider_amount - p_fee_kept;
  end if;

  -- Refund or split ends the deal: later, unstarted milestones are refunded in full.
  if p_resolution <> 'RELEASED' then
    for v_m in select * from public.milestones where deal_id = v_x.deal_id and status = 'PENDING' for update loop
      perform public.transition_milestone(v_m.id, 'REFUNDED', 'admin', p_admin, 'Refunded with dispute');
      v_refund := v_refund + v_m.provider_net_cents + v_m.platform_fee_cents;
    end loop;
  end if;

  select * into v_d from public.deals where id = v_x.deal_id;
  if v_refund > 0 then
    insert into public.payouts (deal_id, recipient_id, kind, currency, amount_cents, idempotency_key)
    values (v_d.id, v_d.buyer_id, case when p_resolution = 'REFUNDED' then 'refund' else 'split_buyer' end::public.payout_kind,
      v_d.currency, v_refund, 'refund:' || p_dispute_id);
    insert into public.ledger_entries (deal_id, payout_id, entry_type, direction, currency,
      pass_through_amount_cents, platform_fee_amount_cents, idempotency_key, created_by)
    values (v_d.id, (select id from public.payouts where idempotency_key = 'refund:' || p_dispute_id),
      case when p_resolution = 'REFUNDED' then 'REFUND_TO_BUYER' else 'SPLIT_TO_BUYER' end::public.ledger_entry_type,
      'out', v_d.currency, v_refund, 0, 'refund:' || p_dispute_id, p_admin);
  end if;

  update public.disputes set status = 'resolved', resolution = p_resolution, resolved_by = p_admin, resolved_at = now(),
    resolution_note = p_note,
    provider_amount_cents = case when p_resolution = 'SPLIT_SETTLED' then p_provider_amount end,
    buyer_amount_cents = case when p_resolution = 'SPLIT_SETTLED' then v_refund end
  where id = p_dispute_id;

  select count(*) into v_rest from public.milestones where deal_id = v_d.id
    and status not in ('RELEASED', 'REFUNDED', 'SPLIT_SETTLED', 'CANCELLED');
  if p_resolution = 'RELEASED' and v_rest > 0 then
    return public.transition_deal(v_d.id, 'IN_PROGRESS', 'admin', p_admin, 'Dispute resolved for provider');
  end if;
  return public.transition_deal(v_d.id, p_resolution::text::public.deal_status, 'admin', p_admin, p_note);
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'public.create_deal(jsonb, jsonb, jsonb)',
    'public.confirm_funding(uuid, text, uuid)',
    'public.start_milestone(uuid, public.actor_role, uuid)',
    'public.pay_milestone(public.milestones, uuid, bigint, bigint, text)',
    'public.release_milestone(uuid, public.actor_role, uuid)',
    'public.open_dispute(uuid, public.actor_role, uuid, text)',
    'public.resolve_dispute(uuid, public.dispute_resolution, uuid, bigint, bigint, text)'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
