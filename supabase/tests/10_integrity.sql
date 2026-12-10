-- Money, state machine and append-only checks against the seed data.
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

select pg_temp.expect(not exists (
  select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity), 'RLS on every public table');

select pg_temp.expect((select count(*) from public.provider_profiles) = 10, '10 seeded providers');
select pg_temp.expect(not exists (select 1 from public.deals
  where total_buyer_payable_cents <> provider_net_payout_cents + platform_fee_cents), 'seed fee invariant');
-- Held balance per deal equals what the ledger says.
select pg_temp.expect((select sum(case when direction = 'in' then 1 else -1 end
  * (pass_through_amount_cents + platform_fee_amount_cents)) from public.ledger_entries
  where deal_id = '40000000-0000-4000-8000-000000000004') = 168000 - 50400, 'deal 4 holds the 2 unreleased milestones');

set role service_role;
-- Fee invariant.
select pg_temp.expect_error($$ update public.deals set platform_fee_cents = 1
  where id = '40000000-0000-4000-8000-000000000001' $$, 'fee invariant on update');
-- Locked terms.
select pg_temp.expect_error($$ update public.deals set subtotal_cents = 1, total_buyer_payable_cents = 1
  where id = '40000000-0000-4000-8000-000000000003' $$, 'locked terms');
-- Marketplace deals are always buyer-paid.
select pg_temp.expect_error($$ update public.deals set fee_payer = 'provider'
  where id = '40000000-0000-4000-8000-000000000001' $$, 'marketplace fee payer');
-- Milestone sums (deferred to commit, so force immediate checking here).
begin;
set constraints all immediate;
select pg_temp.expect_error($$ update public.milestones set amount_cents = amount_cents + 1
  where id = '50000000-0000-4000-8000-000000000011' $$, 'milestones must sum to subtotal');
commit;

-- Strict transitions and roles.
select pg_temp.expect_error($$ update public.deals set status = 'FUNDED'
  where id = '40000000-0000-4000-8000-000000000001' $$, 'DRAFT -> FUNDED');
select pg_temp.expect_error($$ select public.transition_deal('40000000-0000-4000-8000-000000000002', 'FUNDED',
  'buyer', '20000000-0000-4000-8000-000000000002') $$, 'buyer cannot confirm funding');
select pg_temp.expect_error($$ select public.transition_deal('40000000-0000-4000-8000-000000000002', 'FUNDED',
  'admin', '20000000-0000-4000-8000-000000000002') $$, 'non-admin posing as admin');
select public.transition_deal('40000000-0000-4000-8000-000000000002', 'FUNDED', 'admin',
  '30000000-0000-4000-8000-000000000001', 'test');

-- Milestones: work frozen unless funded; revision cap; live window needs a deadline.
select pg_temp.expect_error($$ select public.transition_milestone('50000000-0000-4000-8000-000000000011',
  'IN_PROGRESS', 'provider', '10000000-0000-4000-8000-000000000001') $$, 'draft deal frozen');
select public.transition_milestone('50000000-0000-4000-8000-000000000021', 'IN_PROGRESS', 'provider', '10000000-0000-4000-8000-000000000002');
select public.transition_milestone('50000000-0000-4000-8000-000000000021', 'DRAFT_SUBMITTED', 'provider', '10000000-0000-4000-8000-000000000002');
select public.transition_milestone('50000000-0000-4000-8000-000000000021', 'REVISION_REQUESTED', 'buyer', '20000000-0000-4000-8000-000000000002');
select public.transition_milestone('50000000-0000-4000-8000-000000000021', 'DRAFT_SUBMITTED', 'provider', '10000000-0000-4000-8000-000000000002');
select pg_temp.expect_error($$ select public.transition_milestone('50000000-0000-4000-8000-000000000021',
  'REVISION_REQUESTED', 'buyer', '20000000-0000-4000-8000-000000000002') $$, 'revision cap 1 reached');
select public.transition_milestone('50000000-0000-4000-8000-000000000021', 'DRAFT_APPROVED', 'buyer', '20000000-0000-4000-8000-000000000002');
select pg_temp.expect_error($$ select public.transition_milestone('50000000-0000-4000-8000-000000000021',
  'DELIVERED_LIVE_WINDOW', 'provider', '10000000-0000-4000-8000-000000000002') $$, 'live window needs deadline');
-- Disputed deal freezes the auto-release.
select pg_temp.expect_error($$ select public.transition_milestone('50000000-0000-4000-8000-000000000071',
  'RELEASED', 'system', null) $$, 'disputed milestone cannot auto-release');

-- Ledger: append-only, no overdraw, currency must match, idempotent.
select pg_temp.expect_error($$ update public.ledger_entries set platform_fee_amount_cents = 0 $$, 'ledger update');
select pg_temp.expect_error($$ delete from public.ledger_entries $$, 'ledger delete');
select pg_temp.expect_error($$ insert into public.ledger_entries (deal_id, entry_type, direction, currency,
  pass_through_amount_cents, platform_fee_amount_cents, idempotency_key) values
  ('40000000-0000-4000-8000-000000000003', 'RELEASE_TO_PROVIDER', 'out', 'EUR', 99999, 0, 'overdraw-test') $$, 'overdraw');
select pg_temp.expect_error($$ insert into public.ledger_entries (deal_id, entry_type, direction, currency,
  pass_through_amount_cents, platform_fee_amount_cents, idempotency_key) values
  ('40000000-0000-4000-8000-000000000003', 'FUNDING_RECEIVED', 'in', 'ALL', 1, 0, 'currency-test') $$, 'currency');
select pg_temp.expect_error($$ insert into public.ledger_entries (deal_id, entry_type, direction, currency,
  pass_through_amount_cents, platform_fee_amount_cents, idempotency_key) values
  ('40000000-0000-4000-8000-000000000003', 'FUNDING_RECEIVED', 'in', 'EUR', 1, 0,
   'fund:40000000-0000-4000-8000-000000000003') $$, 'idempotency key');
select pg_temp.expect_error($$ delete from public.deal_events $$, 'events append-only');
insert into public.messages (deal_id, sender_id, body, body_redacted) values ('40000000-0000-4000-8000-000000000004',
  '20000000-0000-4000-8000-000000000003', 'Call me on +355 69 123 4567', 'Call me on [hidden]');
select pg_temp.expect_error($$ update public.messages set body = 'x' $$, 'messages append-only');
reset role;
select pg_temp.expect_error($$ truncate public.ledger_entries cascade $$, 'owner cannot truncate ledger');
\echo 'integrity: all checks passed'
