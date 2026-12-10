-- KYC and payout accounts. Withdrawals need approved KYC and a matching account-holder name.

create table public.kyc_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  legal_name text not null check (char_length(legal_name) between 3 and 120),
  document_type text not null check (document_type in ('id_card', 'passport', 'business_registration')),
  document_path text not null,
  status public.review_status not null default 'pending',
  rejection_reason text check (char_length(rejection_reason) <= 500),
  reviewed_by uuid references auth.users (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint kyc_review_fields check ((status = 'pending') = (reviewed_at is null))
);
create unique index kyc_one_open_per_user on public.kyc_verifications (user_id) where status in ('pending', 'approved');

alter table public.kyc_verifications enable row level security;
create policy "kyc: read own or admin" on public.kyc_verifications for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "kyc: submit own" on public.kyc_verifications for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending' and reviewed_by is null);
revoke update, delete, truncate on public.kyc_verifications from anon, authenticated;
revoke insert on public.kyc_verifications from anon;

-- Lowercase, strip accents/punctuation/extra spaces so "Ëndri  Hoxha" matches "ENDRI HOXHA".
create function public.normalize_person_name(p text)
returns text language sql immutable set search_path = '' as $$
  select trim(regexp_replace(
    lower(translate(p, 'ËëÇçÉéÈèÀàÂâÔôÜüÖö', 'EeCcEeEeAaAaOoUuOo')),
    '[^a-z0-9]+', ' ', 'g'));
$$;

create table public.payout_accounts (
  provider_id uuid primary key references public.provider_profiles (user_id) on delete cascade,
  iban text not null check (iban ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$'),
  account_holder_name text not null check (char_length(account_holder_name) between 3 and 120),
  iban_hash text not null,
  updated_at timestamptz not null default now()
);
create index payout_accounts_iban_hash_idx on public.payout_accounts (iban_hash);
create trigger payout_accounts_updated before update on public.payout_accounts
  for each row execute function public.set_updated_at();

alter table public.payout_accounts enable row level security;
create policy "payout_accounts: read own or admin" on public.payout_accounts for select to authenticated
  using (provider_id = (select auth.uid()) or (select public.is_admin()));
-- Written by the server (it computes iban_hash), so no client write policies.
revoke insert, update, delete, truncate on public.payout_accounts from anon, authenticated;

create function public.payout_ready(p_provider uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.payout_accounts pa
    join public.kyc_verifications k on k.user_id = pa.provider_id and k.status = 'approved'
    where pa.provider_id = p_provider
      and public.normalize_person_name(pa.account_holder_name) = public.normalize_person_name(k.legal_name)
  );
$$;
revoke execute on function public.payout_ready(uuid) from public, anon;
grant execute on function public.payout_ready(uuid) to authenticated, service_role;
