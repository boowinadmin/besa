-- Atomic money flows: create, fund, release, dispute resolution.
create function pg_temp.expect_error(p_sql text, p_label text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'EXPECTED FAILURE DID NOT HAPPEN: %', p_label;
exception
  when raise_exception then if sqlerrm like 'EXPECTED FAILURE%' then raise; end if;
  when others then raise notice 'ok (%): %', p_label, sqlerrm;
end; $$;
create function pg_temp.expect(p_ok boolean, p_label text) returns void language plpgsql as $$
begin
  if not coalesce(p_ok, false) then raise exception 'ASSERTION FAILED: %', p_label; end if;
end; $$;

set role service_role;
-- create_deal is atomic: bad milestone sums roll the whole deal back (checked at commit).
begin;
set constraints all immediate;
select pg_temp.expect_error($$ select public.create_deal(
  '{"id":"40000000-0000-4000-8000-000000000099","slug":"zz9zz9zz9z","kind":"campaign","buyer_id":"20000000-0000-4000-8000-000000000001","provider_id":"10000000-0000-4000-8000-000000000002","created_by":"20000000-0000-4000-8000-000000000001","title":"Bad sums","currency":"EUR","fee_rule":"new_marketplace","fee_payer":"buyer","subtotal_cents":10000,"platform_fee_cents":1200,"buyer_fee_cents":1200,"provider_fee_cents":0,"total_buyer_payable_cents":11200,"provider_net_payout_cents":10000}',
  '[{"position":1,"title":"Only half","amount_cents":5000,"provider_net_cents":5000,"platform_fee_cents":600,"revision_cap":1,"review_window_hours":24}]',
  null) $$, 'create_deal checks milestone sums');
commit;

select public.create_deal(
  '{"id":"40000000-0000-4000-8000-000000000098","slug":"zz8zz8zz8z","kind":"campaign","buyer_id":"20000000-0000-4000-8000-000000000001","provider_id":"10000000-0000-4000-8000-000000000002","created_by":"20000000-0000-4000-8000-000000000001","title":"Flow test","currency":"EUR","fee_rule":"new_marketplace","fee_payer":"buyer","subtotal_cents":10000,"platform_fee_cents":1200,"buyer_fee_cents":1200,"provider_fee_cents":0,"total_buyer_payable_cents":11200,"provider_net_payout_cents":10000,"terms_locked_at":"2026-12-10T10:00:00Z","terms_hash":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}',
  '[{"position":1,"title":"TikTok","amount_cents":10000,"provider_net_cents":10000,"platform_fee_cents":1200,"revision_cap":1,"review_window_hours":24}]',
  '{"platform":"tiktok","format":[{"type":"tiktok","count":1}],"required_tags":["#test"],"required_links":[],"posting_deadline":"2026-12-20T10:00:00Z","live_window_hours":24}');
select public.transition_deal('40000000-0000-4000-8000-000000000098', 'AWAITING_FUNDING', 'buyer', '20000000-0000-4000-8000-000000000001');
insert into public.payment_instructions (id, deal_id, rail, reference_code, currency, amount_cents, expires_at)
values ('70000000-0000-4000-8000-000000000098', '40000000-0000-4000-8000-000000000098', 'SEPA', 'ESC-2026-ABCDE0', 'EUR', 11200, now() + interval '48 hours');
select pg_temp.expect_error($$ select public.confirm_funding('70000000-0000-4000-8000-000000000098', 'TX-1',
  '20000000-0000-4000-8000-000000000001') $$, 'only admins confirm funding');
select public.confirm_funding('70000000-0000-4000-8000-000000000098', 'TX-1', '30000000-0000-4000-8000-000000000001');
select pg_temp.expect((select status from public.deals where id = '40000000-0000-4000-8000-000000000098') = 'FUNDED', 'funded');

-- Full happy path to release.
create temporary table m as select id from public.milestones where deal_id = '40000000-0000-4000-8000-000000000098';
select public.start_milestone((select id from m), 'provider', '10000000-0000-4000-8000-000000000002');
select public.transition_milestone((select id from m), 'DRAFT_SUBMITTED', 'provider', '10000000-0000-4000-8000-000000000002');
select public.transition_milestone((select id from m), 'DRAFT_APPROVED', 'buyer', '20000000-0000-4000-8000-000000000001');
select public.transition_milestone((select id from m), 'DELIVERED_LIVE_WINDOW', 'provider', '10000000-0000-4000-8000-000000000002',
  null, now() - interval '1 minute', 'https://tiktok.com/@arber.eats/video/1');
select public.release_milestone((select id from m), 'system', null);
select pg_temp.expect((select status from public.deals where id = '40000000-0000-4000-8000-000000000098') = 'RELEASED', 'deal released');
select pg_temp.expect((select count(*) from public.payouts where milestone_id = (select id from m)) = 1, 'one payout');
select pg_temp.expect((select sum(case when direction = 'in' then 1 else -1 end * (pass_through_amount_cents + platform_fee_amount_cents))
  from public.ledger_entries where deal_id = '40000000-0000-4000-8000-000000000098') = 0, 'escrow fully paid out');
select pg_temp.expect_error($$ select public.release_milestone((select id from m), 'system', null) $$, 'no double release');

-- Milestones run in order.
select pg_temp.expect_error($$ select public.start_milestone('50000000-0000-4000-8000-000000000043', 'provider',
  '10000000-0000-4000-8000-000000000005') $$, 'milestone 3 waits for milestone 2');

-- Split settlement on deal 7: held 20160; provider gets 9000 + fee kept 1080; buyer gets the rest.
select public.resolve_dispute((select id from public.disputes where deal_id = '40000000-0000-4000-8000-000000000007'),
  'SPLIT_SETTLED', '30000000-0000-4000-8000-000000000001', 9000, 1080, 'Half the deliverables were met');
select pg_temp.expect((select status from public.deals where id = '40000000-0000-4000-8000-000000000007') = 'SPLIT_SETTLED', 'split settled');
select pg_temp.expect((select amount_cents from public.payouts where deal_id = '40000000-0000-4000-8000-000000000007'
  and kind = 'split_buyer') = 20160 - 9000 - 1080, 'buyer share');
select pg_temp.expect((select sum(case when direction = 'in' then 1 else -1 end * (pass_through_amount_cents + platform_fee_amount_cents))
  from public.ledger_entries where deal_id = '40000000-0000-4000-8000-000000000007') = 0, 'deal 7 fully settled');

-- Dispute on deal 4 milestone 2 refunded: milestone 3 refunded too, deal REFUNDED.
select public.open_dispute('50000000-0000-4000-8000-000000000042', 'buyer', '20000000-0000-4000-8000-000000000003',
  'Staging site does not match the agreed design at all.');
select public.resolve_dispute((select id from public.disputes where deal_id = '40000000-0000-4000-8000-000000000004'),
  'REFUNDED', '30000000-0000-4000-8000-000000000001', null, null, 'Refund remaining milestones');
select pg_temp.expect((select status from public.deals where id = '40000000-0000-4000-8000-000000000004') = 'REFUNDED', 'deal refunded');
select pg_temp.expect((select amount_cents from public.payouts where deal_id = '40000000-0000-4000-8000-000000000004'
  and kind = 'refund') = 168000 - 50400, 'refund = unreleased milestones incl. fee');
reset role;
\echo 'money flows: all checks passed'
