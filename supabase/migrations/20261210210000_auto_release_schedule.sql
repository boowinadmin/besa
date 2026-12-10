-- Hosting hardening + 5-minute auto-release schedule.
-- Vercel Hobby only allows daily crons, so Supabase pg_cron calls /api/cron/auto-release
-- every 5 minutes. The site URL and bearer token live in Supabase Vault
-- (secrets 'besa_site_url' and 'besa_cron_secret'), never in this file.

-- Trigger function: nobody should call it over the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

do $outer$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron')
     or not exists (select 1 from pg_available_extensions where name = 'pg_net')
     or not exists (select 1 from pg_namespace where nspname = 'vault') then
    raise notice 'pg_cron/pg_net/vault not available: auto-release schedule skipped (local test database)';
    return;
  end if;

  create extension if not exists pg_cron;
  create extension if not exists pg_net with schema extensions;

  execute $fn$
    create or replace function public.trigger_auto_release()
    returns void language plpgsql security definer set search_path = '' as $body$
    declare v_url text; v_secret text;
    begin
      select decrypted_secret into v_url from vault.decrypted_secrets where name = 'besa_site_url';
      select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'besa_cron_secret';
      if v_url is null or v_secret is null then return; end if;
      perform net.http_get(
        url := rtrim(v_url, '/') || '/api/cron/auto-release',
        headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret),
        timeout_milliseconds := 30000);
    end;
    $body$;
  $fn$;
  revoke execute on function public.trigger_auto_release() from public, anon, authenticated;

  perform cron.unschedule(jobid) from cron.job where jobname = 'besa-auto-release';
  perform cron.schedule('besa-auto-release', '*/5 * * * *', 'select public.trigger_auto_release()');
end
$outer$;
