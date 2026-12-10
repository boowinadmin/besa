-- Integrity tests for the escrow schema. Any failed expectation raises and
-- stops scripts/test-db.sh. Runs as the superuser, switching roles to test RLS.

create function pg_temp.expect_error(p_sql text, p_label text) returns void
language plpgsql as $$
begin
  execute p_sql;
  raise exception 'EXPECTED FAILURE DID NOT HAPPEN: %', p_label;
exception
  when raise_exception then
    if sqlerrm like 'EXPECTED FAILURE%' then raise; end if;
  when others then raise notice 'ok (%): %', p_label, sqlerrm;
end;
$$;

create function pg_temp.expect(p_ok boolean, p_label text) returns void
language plpgsql as $$
begin
  if not coalesce(p_ok, false) then raise exception 'ASSERTION FAILED: %', p_label; end if;
end;
$$;

-- 1. Every table in public has RLS enabled.
select pg_temp.expect(not exists (
  select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
), 'RLS enabled on every public table');

-- Fixtures: buyer, seller, stranger, admin.
insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b'),
  ('00000000-0000-0000-0000-00000000000c'),
  ('00000000-0000-0000-0000-00000000000d');
insert into public.platform_admins (user_id) values ('00000000-0000-0000-0000-00000000000d');
select pg_temp.expect((select count(*) from public.profiles) = 4, 'profiles auto-created');

set role service_role;

-- 2. Fee invariant is enforced.
select pg_temp.expect_error($$
  insert into public.escrows (kind, title, created_by, buyer_id, seller_id, currency, amount_minor,
    fee_payer, platform_fee_minor, buyer_total_minor, seller_payout_minor)
  values ('campaign', 'Bad fee', '00000000-0000-0000-0000-00000000000a',
    '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b',
    'EUR', 10000, 'buyer', 500, 10000, 10000)
$$, 'fee invariant');

-- €100 deal, 5% fee paid by buyer: buyer pays 105.00, seller gets 100.00.
insert into public.escrows (id, kind, title, created_by, buyer_id, seller_id, currency, amount_minor,
  fee_payer, platform_fee_minor, buyer_total_minor, seller_payout_minor)
values ('11111111-1111-1111-1111-111111111111', 'campaign', 'Instagram story campaign',
  '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a',
  '00000000-0000-0000-0000-00000000000b', 'EUR', 10000, 'buyer', 500, 10500, 10000);

-- 3. Strict transitions.
select pg_temp.expect_error($$ update public.escrows set status = 'FUNDED'
  where id = '11111111-1111-1111-1111-111111111111' $$, 'DRAFT -> FUNDED skipped a step');
select pg_temp.expect_error($$ select public.transition_escrow('11111111-1111-1111-1111-111111111111',
  'AWAITING_FUNDING', 'seller', '00000000-0000-0000-0000-00000000000a') $$, 'buyer posing as seller');

select public.transition_escrow('11111111-1111-1111-1111-111111111111', 'AWAITING_FUNDING', 'buyer',
  '00000000-0000-0000-0000-00000000000a');

-- 4. Terms frozen after DRAFT.
select pg_temp.expect_error($$ update public.escrows set amount_minor = 1
  where id = '11111111-1111-1111-1111-111111111111' $$, 'amount frozen');

select pg_temp.expect_error($$ select public.transition_escrow('11111111-1111-1111-1111-111111111111',
  'FUNDED', 'buyer', '00000000-0000-0000-0000-00000000000a') $$, 'buyer cannot confirm funding');

insert into public.payment_intents (id, escrow_id, provider, rail, reference_code, currency, amount_minor, expires_at)
values ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111',
  'manual_bank', 'SEPA', 'BESA-7K3M-Q9XR', 'EUR', 10500, now() + interval '7 days');
select pg_temp.expect_error($$ insert into public.payment_intents (escrow_id, provider, rail, reference_code,
  currency, amount_minor, expires_at) values ('11111111-1111-1111-1111-111111111111', 'manual_bank', 'IPSA',
  'BESA-AAAA-BBBB', 'EUR', 10500, now()) $$, 'rail must match currency');

update public.payment_intents set status = 'matched', matched_at = now(), bank_transaction_id = 'STMT-001',
  matched_by = '00000000-0000-0000-0000-00000000000d' where id = '22222222-2222-2222-2222-222222222222';
select public.transition_escrow('11111111-1111-1111-1111-111111111111', 'FUNDED', 'admin',
  '00000000-0000-0000-0000-00000000000d', 'Matched STMT-001');

-- 5. Ledger: funding splits pass-through vs fee; append-only; no overdraw; currency must match.
insert into public.ledger_entries (escrow_id, payment_intent_id, entry_type, direction, currency,
  pass_through_amount, platform_fee_amount, provider, external_ref, idempotency_key)
values ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222',
  'FUNDING_RECEIVED', 'in', 'EUR', 10000, 500, 'manual_bank', 'STMT-001', 'fund:22222222');

select pg_temp.expect_error($$ update public.ledger_entries set pass_through_amount = 1 $$, 'ledger update');
select pg_temp.expect_error($$ delete from public.ledger_entries $$, 'ledger delete');
select pg_temp.expect_error($$ insert into public.ledger_entries (escrow_id, entry_type, direction, currency,
  pass_through_amount, platform_fee_amount, provider, idempotency_key) values
  ('11111111-1111-1111-1111-111111111111', 'RELEASE_TO_SELLER', 'out', 'EUR', 20000, 500, 'manual_bank',
  'overdraw-1') $$, 'cannot pay out more than held');
select pg_temp.expect_error($$ insert into public.ledger_entries (escrow_id, entry_type, direction, currency,
  pass_through_amount, platform_fee_amount, provider, idempotency_key) values
  ('11111111-1111-1111-1111-111111111111', 'FUNDING_RECEIVED', 'in', 'ALL', 100, 0, 'manual_bank',
  'wrongcur-1') $$, 'ledger currency must match escrow');
select pg_temp.expect_error($$ insert into public.ledger_entries (escrow_id, payment_intent_id, entry_type,
  direction, currency, pass_through_amount, platform_fee_amount, provider, idempotency_key) values
  ('11111111-1111-1111-1111-111111111111', null, 'FUNDING_RECEIVED', 'in', 'EUR', 10000, 500, 'manual_bank',
  'fund:22222222') $$, 'idempotency key is unique');

-- 6. Walk to the live window, dispute it, and check auto-release is frozen.
select public.transition_escrow('11111111-1111-1111-1111-111111111111', 'IN_PROGRESS', 'seller', '00000000-0000-0000-0000-00000000000b');
select public.transition_escrow('11111111-1111-1111-1111-111111111111', 'DRAFT_SUBMITTED', 'seller', '00000000-0000-0000-0000-00000000000b');
select public.transition_escrow('11111111-1111-1111-1111-111111111111', 'DRAFT_APPROVED', 'buyer', '00000000-0000-0000-0000-00000000000a');
select pg_temp.expect_error($$ select public.transition_escrow('11111111-1111-1111-1111-111111111111',
  'DELIVERED_LIVE_WINDOW', 'seller', '00000000-0000-0000-0000-00000000000b') $$, 'live window needs deadline');
select public.transition_escrow('11111111-1111-1111-1111-111111111111', 'DELIVERED_LIVE_WINDOW', 'seller',
  '00000000-0000-0000-0000-00000000000b', null, now() + interval '72 hours');
select public.transition_escrow('11111111-1111-1111-1111-111111111111', 'DISPUTED', 'buyer', '00000000-0000-0000-0000-00000000000a');
select pg_temp.expect_error($$ select public.transition_escrow('11111111-1111-1111-1111-111111111111',
  'RELEASED', 'system', null) $$, 'auto-release frozen while disputed');
select pg_temp.expect((select count(*) from public.escrow_events) = 7, 'every transition logged');
select pg_temp.expect_error($$ delete from public.escrow_events $$, 'events append-only');

reset role;

-- Even the database owner cannot rewrite money history.
select pg_temp.expect_error($$ update public.ledger_entries set platform_fee_amount = 0 $$, 'owner ledger update');
select pg_temp.expect_error($$ truncate public.ledger_entries cascade $$, 'owner ledger truncate');

-- 7. RLS from the client's point of view.
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false);
select pg_temp.expect((select count(*) from public.escrows) = 0, 'stranger sees no escrows');
select pg_temp.expect((select count(*) from public.ledger_entries) = 0, 'stranger sees no ledger');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
select pg_temp.expect((select count(*) from public.escrows) = 1, 'seller sees own escrow');
select pg_temp.expect((select count(*) from public.ledger_entries) = 1, 'seller sees own ledger');
select pg_temp.expect((select count(*) from public.profiles) = 1, 'user sees only own profile');
select pg_temp.expect_error($$ insert into public.ledger_entries (escrow_id, entry_type, direction, currency,
  pass_through_amount, platform_fee_amount, provider, idempotency_key) values
  ('11111111-1111-1111-1111-111111111111', 'FUNDING_RECEIVED', 'in', 'EUR', 1, 0, 'manual_bank', 'client-write')
  $$, 'clients cannot write the ledger');
select pg_temp.expect_error($$ update public.escrows set status = 'RELEASED' $$, 'clients cannot change status');
select pg_temp.expect_error($$ insert into public.platform_admins (user_id)
  values ('00000000-0000-0000-0000-00000000000b') $$, 'clients cannot self-promote to admin');
select pg_temp.expect_error($$ select public.transition_escrow('11111111-1111-1111-1111-111111111111',
  'RELEASED', 'admin', '00000000-0000-0000-0000-00000000000d') $$, 'clients cannot call transition_escrow');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000d', false);
select pg_temp.expect((select count(*) from public.escrows) = 1, 'admin sees all escrows');
reset role;

\echo 'escrow integrity: all checks passed'
