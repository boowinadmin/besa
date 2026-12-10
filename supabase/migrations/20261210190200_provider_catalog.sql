-- Public provider profiles, social accounts with bio-code verification, service packages.

create table public.provider_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9](-?[a-z0-9])*$' and char_length(slug) between 3 and 40),
  headline text not null default '' check (char_length(headline) <= 120),
  bio text not null default '' check (char_length(bio) <= 2000),
  category public.provider_category not null,
  audience_tags text[] not null default '{}'
    check (audience_tags <@ array['AL', 'XK', 'DIASPORA']::text[]),
  city text check (char_length(city) <= 60),
  avatar_path text,
  reliability_score smallint not null default 0 check (reliability_score between 0 and 100),
  completed_deals integer not null default 0 check (completed_deals >= 0),
  is_verified boolean not null default false,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index provider_profiles_directory_idx on public.provider_profiles (category) where published;
create trigger provider_profiles_updated before update on public.provider_profiles
  for each row execute function public.set_updated_at();

alter table public.provider_profiles enable row level security;
create policy "provider_profiles: public when published" on public.provider_profiles for select
  to anon, authenticated
  using (published or user_id = (select auth.uid()) or (select public.is_admin()));
create policy "provider_profiles: insert own" on public.provider_profiles for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "provider_profiles: update own" on public.provider_profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke insert, update, delete, truncate on public.provider_profiles from anon, authenticated;
grant insert (user_id, slug, headline, bio, category, audience_tags, city, avatar_path, published)
  on public.provider_profiles to authenticated;
grant update (slug, headline, bio, category, audience_tags, city, avatar_path, published)
  on public.provider_profiles to authenticated;

create table public.provider_social_accounts (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.provider_profiles (user_id) on delete cascade,
  platform public.social_platform not null,
  handle text not null check (handle ~ '^[A-Za-z0-9._]{1,40}$'),
  url text not null check (url ~ '^https://'),
  followers integer check (followers >= 0),
  bio_code text not null check (bio_code ~ '^BESA-[0-9]{4}$'),
  status public.review_status not null default 'pending',
  verified_by uuid references auth.users (id),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (platform, handle),
  constraint social_verified_fields check ((status = 'approved') = (verified_at is not null))
);
create index provider_social_accounts_provider_idx on public.provider_social_accounts (provider_id);

alter table public.provider_social_accounts enable row level security;
create policy "social: public when approved" on public.provider_social_accounts for select to anon, authenticated
  using (status = 'approved' or provider_id = (select auth.uid()) or (select public.is_admin()));
revoke insert, update, delete, truncate on public.provider_social_accounts from anon, authenticated;

create table public.service_packages (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.provider_profiles (user_id) on delete cascade,
  title text not null check (char_length(title) between 3 and 100),
  description text not null default '' check (char_length(description) <= 2000),
  deliverables text[] not null check (cardinality(deliverables) between 1 and 20),
  turnaround_days smallint not null check (turnaround_days between 1 and 60),
  revision_cap smallint not null default 1 check (revision_cap between 0 and 10),
  price_cents bigint not null check (price_cents > 0),
  currency public.currency_code not null default 'EUR' check (currency = 'EUR'),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index service_packages_provider_idx on public.service_packages (provider_id) where active;
create trigger service_packages_updated before update on public.service_packages
  for each row execute function public.set_updated_at();

alter table public.service_packages enable row level security;
create policy "packages: public when active and published" on public.service_packages for select
  to anon, authenticated
  using (
    provider_id = (select auth.uid()) or (select public.is_admin())
    or (active and exists (select 1 from public.provider_profiles p where p.user_id = provider_id and p.published))
  );
create policy "packages: insert own" on public.service_packages for insert to authenticated
  with check (provider_id = (select auth.uid()));
create policy "packages: update own" on public.service_packages for update to authenticated
  using (provider_id = (select auth.uid())) with check (provider_id = (select auth.uid()));
create policy "packages: delete own" on public.service_packages for delete to authenticated
  using (provider_id = (select auth.uid()));
revoke truncate on public.service_packages from anon, authenticated;
revoke insert, update, delete on public.service_packages from anon;
