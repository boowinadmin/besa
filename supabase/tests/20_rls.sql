-- RLS from the client's point of view: anon, stranger, party, admin.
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
create function pg_temp.as_user(p uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p::text, false);
$$;

-- Anonymous visitors: directory and escrow links only.
set role anon;
select pg_temp.expect((select count(*) from public.provider_profiles) = 10, 'anon sees published providers');
select pg_temp.expect((select count(*) from public.provider_social_accounts) = 3, 'anon sees approved socials only');
select pg_temp.expect((select count(*) from public.get_escrow_link('lg7k2m9q4x')) = 1, 'anon reads escrow link');
select pg_temp.expect((select count(*) from public.get_escrow_link('k7m2q9x4ta')) = 0, 'non-link deal hidden');
select pg_temp.expect((select count(*) from public.deals) = 0, 'anon reads no deals');
select pg_temp.expect((select count(*) from public.ledger_entries) = 0, 'anon reads no ledger');
select pg_temp.expect((select count(*) from public.profiles) = 0, 'anon reads no profiles');
select pg_temp.expect((select count(*) from public.payout_accounts) = 0, 'anon reads no IBANs');
reset role;

set role authenticated;
-- Stranger (provider 9, no deals).
select pg_temp.as_user('10000000-0000-4000-8000-000000000009');
select pg_temp.expect((select count(*) from public.deals) = 0, 'stranger sees no deals');
select pg_temp.expect((select count(*) from public.ledger_entries) = 0, 'stranger sees no ledger');
select pg_temp.expect((select count(*) from public.profile_contacts) = 1, 'stranger sees only own contact');
select pg_temp.expect((select count(*) from public.get_deal_messages('40000000-0000-4000-8000-000000000004')) = 0, 'stranger sees no chat');
select pg_temp.expect((select count(*) from public.audit_logs) = 0, 'stranger sees no audit logs');

-- Klea (provider on deals 1, 5, 6).
select pg_temp.as_user('10000000-0000-4000-8000-000000000001');
select pg_temp.expect((select count(*) from public.deals) = 3, 'provider sees own deals');
select pg_temp.expect((select count(*) from public.profile_contacts) = 2, 'own contact + funded counterparty');
select pg_temp.expect_error($$ update public.profiles set role = 'buyer' where id = '10000000-0000-4000-8000-000000000001' $$, 'role locked');
select pg_temp.expect_error($$ update public.provider_profiles set is_verified = true $$, 'cannot self-verify');
select pg_temp.expect_error($$ update public.provider_profiles set reliability_score = 100 $$, 'cannot set score');
select pg_temp.expect_error($$ insert into public.admin_users values ('10000000-0000-4000-8000-000000000001') $$, 'no self-admin');
select pg_temp.expect_error($$ update public.deals set status = 'RELEASED' $$, 'no client status change');
select pg_temp.expect_error($$ insert into public.ledger_entries (deal_id, entry_type, direction, currency,
  pass_through_amount_cents, platform_fee_amount_cents, idempotency_key) values
  ('40000000-0000-4000-8000-000000000005', 'FUNDING_RECEIVED', 'in', 'EUR', 1, 0, 'client-write') $$, 'no client ledger write');
select pg_temp.expect_error($$ select public.transition_deal('40000000-0000-4000-8000-000000000001', 'CANCELLED',
  'provider', '10000000-0000-4000-8000-000000000001') $$, 'clients cannot call transition_deal');
update public.provider_profiles set headline = 'Updated headline' where user_id = '10000000-0000-4000-8000-000000000001';
select pg_temp.expect((select count(*) from public.provider_profiles where headline = 'Updated headline') = 1, 'provider edits own text');
update public.provider_profiles set headline = 'hijack' where user_id = '10000000-0000-4000-8000-000000000002';
select pg_temp.expect((select count(*) from public.provider_profiles where headline = 'hijack') = 0, 'cannot edit others');
select pg_temp.expect_error($$ insert into public.kyc_verifications (user_id, legal_name, document_type, document_path, status)
  values ('10000000-0000-4000-8000-000000000001', 'Klea Murati', 'id_card', 'x', 'approved') $$, 'cannot self-approve KYC');

-- Buyer 1 (Ardit) on draft deal 1: provider contacts stay hidden before funding.
select pg_temp.as_user('20000000-0000-4000-8000-000000000001');
select pg_temp.expect((select count(*) from public.profile_contacts) = 1, 'unfunded deal hides contacts');
select pg_temp.expect((select count(*) from public.disputes) = 0, 'buyer sees no foreign disputes');

-- Admin sees everything.
select pg_temp.as_user('30000000-0000-4000-8000-000000000001');
select pg_temp.expect((select count(*) from public.deals) = 8, 'admin sees all deals');
select pg_temp.expect((select count(*) from public.audit_logs) >= 8, 'admin sees audit logs');
select pg_temp.expect((select count(*) from public.deal_flags) = 1, 'admin sees flags');
reset role;
\echo 'rls: all checks passed'
