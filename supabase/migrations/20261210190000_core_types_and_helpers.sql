-- Enums and shared helpers. Money is always bigint cents. Never numeric/float.

create type public.currency_code as enum ('EUR', 'ALL');
create type public.user_role as enum ('buyer', 'provider');
create type public.actor_role as enum ('buyer', 'provider', 'admin', 'system');
create type public.provider_category as enum ('influencer', 'ugc_video', 'design', 'web_dev', 'photography');
create type public.social_platform as enum ('instagram', 'tiktok', 'youtube', 'facebook');
create type public.review_status as enum ('pending', 'approved', 'rejected');
create type public.deal_kind as enum ('campaign', 'milestone_project', 'escrow_link');
create type public.deal_status as enum (
  'DRAFT', 'AWAITING_FUNDING', 'FUNDED', 'IN_PROGRESS', 'RELEASED',
  'DISPUTED', 'REFUNDED', 'SPLIT_SETTLED', 'CANCELLED'
);
create type public.milestone_status as enum (
  'PENDING', 'IN_PROGRESS', 'DRAFT_SUBMITTED', 'REVISION_REQUESTED', 'DRAFT_APPROVED',
  'DELIVERED_LIVE_WINDOW', 'RELEASED', 'DISPUTED', 'REFUNDED', 'SPLIT_SETTLED', 'CANCELLED'
);
create type public.fee_rule as enum ('new_marketplace', 'repeat', 'escrow_link');
create type public.fee_payer as enum ('buyer', 'provider', 'split');

create function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Guard for append-only tables: blocks UPDATE/DELETE/TRUNCATE for every role.
create function public.reject_mutation()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception '% is append-only: % is not allowed', tg_table_name, tg_op
    using errcode = 'restrict_violation';
end;
$$;
