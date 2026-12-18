-- Garimpo · Migração 11: V1 com Tiflux (briefing de 18/12). Só acréscimos.

-- Revenda: segredo do webhook (guardamos só o hash) e destinatários do resumo diário.
alter table revendas add column if not exists webhook_segredo_sha256 text;
alter table revendas add column if not exists emails_resumo text[] not null default '{}';

-- Token da API v2 do Tiflux: fica no Vault; aqui só a referência e o estado da sincronização.
create table if not exists integracoes_tiflux (
  revenda_id           uuid primary key references revendas(id) on delete cascade,
  vault_secret_id      uuid,
  ativo                boolean not null default false,
  ultima_sync_chats_em timestamptz,
  ultimo_erro          text,
  atualizado_em        timestamptz not null default now()
);
alter table integracoes_tiflux enable row level security;
alter table integracoes_tiflux force row level security;
revoke all on integracoes_tiflux from anon;
revoke insert, update, delete on integracoes_tiflux from authenticated;
create policy integracao_tiflux_ler on integracoes_tiflux for select to authenticated
  using (revenda_id = privado.revenda_atual() and privado.eh_admin_revenda());

-- Cliente: chave do Tiflux (CNPJ > id Tiflux > telefone, briefing §5).
alter table clientes add column if not exists tiflux_cliente_id bigint;
alter table clientes add column if not exists telefone text;
create unique index if not exists clientes_tiflux_unico on clientes (revenda_id, tiflux_cliente_id) where tiflux_cliente_id is not null;

-- Conversa: triagem, payload bruto e marca para buscar o restante pela API.
alter table conversas add column if not exists triagem_status text not null default 'pendente'
  check (triagem_status in ('pendente', 'com_sinal', 'sem_sinal'));
alter table conversas add column if not exists triagem_sinal text;
alter table conversas add column if not exists raw_payload jsonb;
alter table conversas add column if not exists precisa_sincronizar boolean not null default false;
alter table conversas add column if not exists atualizada_em timestamptz not null default now();
create index if not exists conversas_triagem on conversas (revenda_id, triagem_status);
create index if not exists conversas_sincronizar on conversas (revenda_id) where precisa_sincronizar;

-- Oportunidade: de qual conversa veio e quando foi enviada no resumo.
alter table oportunidades add column if not exists conversa_id uuid references conversas(id) on delete set null;
alter table oportunidades add column if not exists enviada_em timestamptz;

-- Execuções diárias (briefing: "runs"): custo por rodada.
create table if not exists execucoes (
  id                    uuid primary key default gen_random_uuid(),
  revenda_id            uuid not null references revendas(id) on delete cascade,
  tipo                  text not null default 'diaria',
  iniciada_em           timestamptz not null default now(),
  terminada_em          timestamptz,
  mensagens_lidas       integer not null default 0,
  oportunidades_geradas integer not null default 0,
  tokens_entrada        integer not null default 0,
  tokens_saida          integer not null default 0,
  custo_usd             numeric(12,6) not null default 0,
  erro                  text
);
create index if not exists execucoes_revenda on execucoes (revenda_id, iniciada_em desc);
alter table execucoes enable row level security;
alter table execucoes force row level security;
revoke all on execucoes from anon;
revoke insert, update, delete on execucoes from authenticated;
create policy execucoes_ler on execucoes for select to authenticated
  using ((revenda_id = privado.revenda_atual() and privado.eh_admin_revenda()) or privado.eh_admin_garimpo());

-- ── Funções de configuração (admin da revenda) ────────────────────────────────────────

-- Salva o token do Tiflux no Vault. O token nunca volta para a tela.
create or replace function configurar_tiflux(p_token text) returns void
language plpgsql security definer set search_path = public, vault as $$
declare
  v_revenda uuid := privado.revenda_atual();
  v_atual uuid;
begin
  if v_revenda is null or not privado.eh_admin_revenda() then
    raise exception 'Só o administrador da revenda pode configurar o Tiflux.';
  end if;
  if coalesce(length(trim(p_token)), 0) < 10 then
    raise exception 'Token inválido.';
  end if;
  select vault_secret_id into v_atual from integracoes_tiflux where revenda_id = v_revenda;
  if v_atual is not null then
    perform vault.update_secret(v_atual, trim(p_token));
  else
    v_atual := vault.create_secret(trim(p_token), 'tiflux_' || v_revenda::text, 'Token API v2 do Tiflux');
  end if;
  insert into integracoes_tiflux (revenda_id, vault_secret_id, ativo, ultimo_erro, atualizado_em)
  values (v_revenda, v_atual, true, null, now())
  on conflict (revenda_id) do update set vault_secret_id = excluded.vault_secret_id, ativo = true, ultimo_erro = null, atualizado_em = now();
end $$;

-- Gera um novo segredo do webhook. Devolve o texto UMA vez; guarda só o hash.
create or replace function gerar_segredo_webhook() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_revenda uuid := privado.revenda_atual();
  v_segredo text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  if v_revenda is null or not privado.eh_admin_revenda() then
    raise exception 'Só o administrador da revenda pode gerar o segredo do webhook.';
  end if;
  update revendas set webhook_segredo_sha256 = encode(extensions.digest(v_segredo, 'sha256'), 'hex') where id = v_revenda;
  return v_segredo;
end $$;

revoke execute on function configurar_tiflux(text), gerar_segredo_webhook() from public, anon;
grant execute on function configurar_tiflux(text), gerar_segredo_webhook() to authenticated;

-- ── Funções só para as Edge Functions (service_role) ─────────────────────────────────
create or replace function servico_token_tiflux(p_revenda uuid) returns text
language sql stable security definer set search_path = public, vault as $$
  select s.decrypted_secret from integracoes_tiflux i
  join vault.decrypted_secrets s on s.id = i.vault_secret_id
  where i.revenda_id = p_revenda and i.ativo
$$;
revoke execute on function servico_token_tiflux(uuid) from public, anon, authenticated;
grant execute on function servico_token_tiflux(uuid) to service_role;

-- Segredo da rotina agendada (criado uma vez no Vault).
do $$ begin
  if not exists (select 1 from vault.secrets where name = 'garimpo_cron') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(24), 'hex'), 'garimpo_cron', 'Autentica o pg_cron nas Edge Functions');
  end if;
end $$;
create or replace function servico_segredo_cron() returns text
language sql stable security definer set search_path = public, vault as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'garimpo_cron'
$$;
revoke execute on function servico_segredo_cron() from public, anon, authenticated;
grant execute on function servico_segredo_cron() to service_role;

-- LGPD (briefing §8): apagar todos os dados de uma revenda ao fim do contrato. Só admin do Garimpo.
create or replace function apagar_dados_revenda(p_revenda uuid) returns void
language plpgsql security definer set search_path = public, vault as $$
declare v_segredo uuid;
begin
  if not privado.eh_admin_garimpo() then
    raise exception 'Só o administrador do Garimpo pode apagar uma revenda.';
  end if;
  select vault_secret_id into v_segredo from integracoes_tiflux where revenda_id = p_revenda;
  delete from revendas where id = p_revenda; -- cascata: clientes, conversas, oportunidades, uso, execuções...
  if v_segredo is not null then delete from vault.secrets where id = v_segredo; end if;
end $$;
revoke execute on function apagar_dados_revenda(uuid) from public, anon;
grant execute on function apagar_dados_revenda(uuid) to authenticated;
