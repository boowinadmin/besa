-- Storage buckets. Paths: deliverables/<deal_id>/<milestone_id>/<file>, receipts/<deal_id>/<file>,
-- kyc/<user_id>/<file>, avatars/<user_id>/<file>.

insert into storage.buckets (id, name, public, file_size_limit) values
  ('deliverables', 'deliverables', false, 104857600),
  ('receipts', 'receipts', false, 10485760),
  ('kyc', 'kyc', false, 10485760),
  ('avatars', 'avatars', true, 2097152)
on conflict (id) do nothing;

create function public.storage_deal_id(p_name text)
returns uuid language sql immutable set search_path = '' as $$
  select case when split_part(p_name, '/', 1) ~ '^[0-9a-f-]{36}$' then split_part(p_name, '/', 1)::uuid end;
$$;

create policy "deliverables: parties read" on storage.objects for select to authenticated
  using (bucket_id in ('deliverables', 'receipts')
         and ((select public.is_deal_party(public.storage_deal_id(name))) or (select public.is_admin())));
create policy "deliverables: parties upload" on storage.objects for insert to authenticated
  with check (bucket_id in ('deliverables', 'receipts')
              and (select public.is_deal_party(public.storage_deal_id(name))));

create policy "kyc: owner and admin read" on storage.objects for select to authenticated
  using (bucket_id = 'kyc' and (split_part(name, '/', 1) = (select auth.uid())::text or (select public.is_admin())));
create policy "kyc: owner upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'kyc' and split_part(name, '/', 1) = (select auth.uid())::text);

create policy "avatars: public read" on storage.objects for select to anon, authenticated
  using (bucket_id = 'avatars');
create policy "avatars: owner write" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and split_part(name, '/', 1) = (select auth.uid())::text);
create policy "avatars: owner update" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and split_part(name, '/', 1) = (select auth.uid())::text);
