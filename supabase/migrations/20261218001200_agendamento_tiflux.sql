-- Garimpo · Migração 12: sincronização do Tiflux a cada 15 minutos (pg_cron + pg_net).
create extension if not exists pg_net;
create extension if not exists pg_cron;

-- Chama a sincronização com o segredo lido do Vault na hora (não fica gravado no job).
create or replace function privado.disparar_sincronizacao_tiflux() returns bigint
language sql security definer set search_path = public, vault, net as $$
  select net.http_post(
    url := 'https://mnlqyifbgrqemgjjpgaz.supabase.co/functions/v1/sincronizar-tiflux',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-garimpo-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'garimpo_cron')),
    body := '{}'::jsonb,
    timeout_milliseconds := 150000)
$$;
revoke execute on function privado.disparar_sincronizacao_tiflux() from public, authenticated, anon;

select cron.unschedule('sincronizar-tiflux') where exists (select 1 from cron.job where jobname = 'sincronizar-tiflux');
select cron.schedule('sincronizar-tiflux', '*/15 * * * *', 'select privado.disparar_sincronizacao_tiflux()');
