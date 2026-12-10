-- Atomic money flows. Service role only. TS validates and computes amounts
-- (fee engine, settlement math); these functions apply them in one transaction
-- and the table constraints/triggers re-check every invariant.

create function public.create_deal(p_deal jsonb, p_milestones jsonb, p_brief jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid := (p_deal ->> 'id')::uuid; m jsonb;
begin
  insert into public.deals (id, slug, kind, buyer_id, provider_id, package_id, created_by, title, summary, currency,
    fee_rule, fee_payer, subtotal_cents, platform_fee_cents, buyer_fee_cents, provider_fee_cents,
    total_buyer_payable_cents, provider_net_payout_cents, deadline_at, terms_locked_at, terms_hash)
  values (v_id, p_deal ->> 'slug', (p_deal ->> 'kind')::public.deal_kind, (p_deal ->> 'buyer_id')::uuid,
    (p_deal ->> 'provider_id')::uuid, (p_deal ->> 'package_id')::uuid, (p_deal ->> 'created_by')::uuid,
    p_deal ->> 'title', coalesce(p_deal ->> 'summary', ''), (p_deal ->> 'currency')::public.currency_code,
    (p_deal ->> 'fee_rule')::public.fee_rule, (p_deal ->> 'fee_payer')::public.fee_payer,
    (p_deal ->> 'subtotal_cents')::bigint, (p_deal ->> 'platform_fee_cents')::bigint,
    (p_deal ->> 'buyer_fee_cents')::bigint, (p_deal ->> 'provider_fee_cents')::bigint,
    (p_deal ->> 'total_buyer_payable_cents')::bigint, (p_deal ->> 'provider_net_payout_cents')::bigint,
    (p_deal ->> 'deadline_at')::timestamptz, (p_deal ->> 'terms_locked_at')::timestamptz, p_deal ->> 'terms_hash');

  for m in select * from jsonb_array_elements(p_milestones) loop
    insert into public.milestones (deal_id, position, title, description, amount_cents, provider_net_cents,
      platform_fee_cents, revision_cap, review_window_hours, due_at)
    values (v_id, (m ->> 'position')::smallint, m ->> 'title', coalesce(m ->> 'description', ''),
      (m ->> 'amount_cents')::bigint, (m ->> 'provider_net_cents')::bigint, (m ->> 'platform_fee_cents')::bigint,
      (m ->> 'revision_cap')::smallint, (m ->> 'review_window_hours')::smallint, (m ->> 'due_at')::timestamptz);
  end loop;

  if p_brief is not null and jsonb_typeof(p_brief) = 'object' then
    insert into public.campaign_briefs (deal_id, platform, format, required_tags, required_links, posting_deadline,
      draft_approval_required, live_window_hours)
    values (v_id, (p_brief ->> 'platform')::public.social_platform, p_brief -> 'format',
      array(select jsonb_array_elements_text(p_brief -> 'required_tags')),
      array(select jsonb_array_elements_text(p_brief -> 'required_links')),
      (p_brief ->> 'posting_deadline')::timestamptz, coalesce((p_brief ->> 'draft_approval_required')::boolean, true),
      (p_brief ->> 'live_window_hours')::smallint);
  end if;
  return v_id;
end;
$$;

-- Admin matched the bank transfer: record the deposit and mark the deal FUNDED.
create function public.confirm_funding(p_instruction_id uuid, p_bank_tx text, p_admin uuid)
returns public.deals language plpgsql security definer set search_path = '' as $$
declare v_i public.payment_instructions; v_d public.deals;
begin
  select * into v_i from public.payment_instructions where id = p_instruction_id for update;
  if not found or v_i.status not in ('pending', 'receipt_uploaded') then
    raise exception 'payment instruction % is not open', p_instruction_id using errcode = 'check_violation';
  end if;
  select * into v_d from public.deals where id = v_i.deal_id for update;
  if v_i.amount_cents <> v_d.total_buyer_payable_cents or v_i.currency <> v_d.currency then
    raise exception 'instruction does not match deal total' using errcode = 'check_violation';
  end if;
  update public.payment_instructions set status = 'confirmed', bank_transaction_id = p_bank_tx,
    confirmed_by = p_admin, confirmed_at = now() where id = p_instruction_id;
  insert into public.ledger_entries (deal_id, payment_instruction_id, entry_type, direction, currency,
    pass_through_amount_cents, platform_fee_amount_cents, idempotency_key, created_by, memo)
  values (v_d.id, v_i.id, 'FUNDING_RECEIVED', 'in', v_d.currency, v_d.provider_net_payout_cents,
    v_d.platform_fee_cents, 'fund:' || v_d.id, p_admin, 'Bank transfer ' || p_bank_tx);
  return public.transition_deal(v_d.id, 'FUNDED', 'admin', p_admin, 'Funds secured: ' || p_bank_tx);
end;
$$;

-- Start a milestone (milestones run in order). Moves a FUNDED deal to IN_PROGRESS.
create function public.start_milestone(p_milestone_id uuid, p_role public.actor_role, p_actor uuid)
returns public.milestones language plpgsql security definer set search_path = '' as $$
declare v_m public.milestones; v_d public.deals;
begin
  select * into v_m from public.milestones where id = p_milestone_id;
  select * into v_d from public.deals where id = v_m.deal_id for update;
  if exists (select 1 from public.milestones where deal_id = v_m.deal_id and position < v_m.position
             and status <> 'RELEASED') then
    raise exception 'earlier milestones must be released first' using errcode = 'check_violation';
  end if;
  if v_d.status = 'FUNDED' then perform public.transition_deal(v_d.id, 'IN_PROGRESS', p_role, p_actor); end if;
  return public.transition_milestone(p_milestone_id, 'IN_PROGRESS', p_role, p_actor);
end;
$$;

-- Pays a milestone out to the provider: payout row + ledger entry; closes the deal when all are released.
create function public.pay_milestone(p_m public.milestones, p_actor uuid, p_amount bigint, p_fee bigint, p_kind text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_d public.deals; v_pa public.payout_accounts; v_payout uuid;
begin
  select * into v_d from public.deals where id = p_m.deal_id;
  if public.payout_ready(v_d.provider_id) then
    select * into v_pa from public.payout_accounts where provider_id = v_d.provider_id;
  end if;
  if p_amount > 0 then
    insert into public.payouts (deal_id, milestone_id, recipient_id, kind, currency, amount_cents, iban,
      account_holder_name, idempotency_key)
    values (v_d.id, p_m.id, v_d.provider_id, p_kind::public.payout_kind, v_d.currency, p_amount, v_pa.iban,
      v_pa.account_holder_name, p_kind || ':' || p_m.id)
    returning id into v_payout;
  end if;
  insert into public.ledger_entries (deal_id, milestone_id, payout_id, entry_type, direction, currency,
    pass_through_amount_cents, platform_fee_amount_cents, idempotency_key, created_by)
  values (v_d.id, p_m.id, v_payout,
    case when p_kind = 'release' then 'RELEASE_TO_PROVIDER' else 'SPLIT_TO_PROVIDER' end::public.ledger_entry_type,
    'out', v_d.currency, p_amount, p_fee, p_kind || ':' || p_m.id, p_actor);
end;
$$;

create function public.release_milestone(p_milestone_id uuid, p_role public.actor_role, p_actor uuid)
returns public.milestones language plpgsql security definer set search_path = '' as $$
declare v_m public.milestones; v_d public.deals;
begin
  v_m := public.transition_milestone(p_milestone_id, 'RELEASED', p_role, p_actor);
  perform public.pay_milestone(v_m, p_actor, v_m.provider_net_cents, v_m.platform_fee_cents, 'release');
  select * into v_d from public.deals where id = v_m.deal_id;
  if v_d.status = 'IN_PROGRESS' and not exists (
       select 1 from public.milestones where deal_id = v_d.id and status <> 'RELEASED') then
    perform public.transition_deal(v_d.id, 'RELEASED', 'system', null, 'All milestones released');
  end if;
  return v_m;
end;
$$;

create function public.open_dispute(p_milestone_id uuid, p_role public.actor_role, p_actor uuid, p_reason text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_m public.milestones; v_id uuid;
begin
  v_m := public.transition_milestone(p_milestone_id, 'DISPUTED', p_role, p_actor, left(p_reason, 1000));
  perform public.transition_deal(v_m.deal_id, 'DISPUTED', p_role, p_actor, 'Dispute opened');
  insert into public.disputes (deal_id, milestone_id, opened_by, opened_by_role, reason)
  values (v_m.deal_id, v_m.id, p_actor, p_role, p_reason) returning id into v_id;
  return v_id;
end;
$$;
