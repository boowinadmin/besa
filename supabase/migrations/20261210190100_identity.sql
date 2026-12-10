-- Profiles, roles, contacts, buyer/provider profiles, admins.

create table public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  granted_at timestamptz not null default now()
);
alter table public.admin_users enable row level security;
create policy "admin_users: read own" on public.admin_users for select to authenticated
  using (user_id = (select auth.uid()));
revoke insert, update, delete, truncate on public.admin_users from anon, authenticated;

create function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;
revoke execute on function public.is_admin() from public;
-- anon needs it because public directory policies OR it in (it returns false for anon).
grant execute on function public.is_admin() to anon, authenticated, service_role;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role,
  display_name text not null default '' check (char_length(display_name) <= 80),
  locale text not null default 'sq' check (locale in ('sq', 'en')),
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

-- Role can be chosen once (null -> value). After that only the service role changes it.
create function public.profiles_lock_role()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.role is not null and new.role is distinct from old.role and current_user <> 'service_role'
     and current_user <> 'postgres' then
    raise exception 'role cannot be changed after onboarding' using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;
create trigger profiles_lock_role before update of role on public.profiles
  for each row execute function public.profiles_lock_role();

alter table public.profiles enable row level security;
create policy "profiles: read own or admin" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy "profiles: update own" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke insert, delete, truncate on public.profiles from anon, authenticated;
revoke update on public.profiles from anon, authenticated;
grant update (role, display_name, locale) on public.profiles to authenticated;

create function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.buyer_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  company_name text check (char_length(company_name) <= 120),
  nipt_nuis text check (nipt_nuis ~ '^[A-Z][0-9]{8}[A-Z]$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger buyer_profiles_updated before update on public.buyer_profiles
  for each row execute function public.set_updated_at();
alter table public.buyer_profiles enable row level security;
create policy "buyer_profiles: read own or admin" on public.buyer_profiles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "buyer_profiles: insert own" on public.buyer_profiles for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "buyer_profiles: update own" on public.buyer_profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke delete, truncate on public.buyer_profiles from anon, authenticated;

create table public.profile_contacts (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  phone text check (char_length(phone) <= 30),
  email text check (char_length(email) <= 254),
  updated_at timestamptz not null default now()
);
create trigger profile_contacts_updated before update on public.profile_contacts
  for each row execute function public.set_updated_at();
alter table public.profile_contacts enable row level security;
create policy "profile_contacts: insert own" on public.profile_contacts for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "profile_contacts: update own" on public.profile_contacts for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke delete, truncate on public.profile_contacts from anon, authenticated;
-- The read policy needs deals, so it is added in the deals migration.

