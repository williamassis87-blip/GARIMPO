-- Garimpo · Migração 2: tabelas
-- Regra: toda tabela de dados de cliente carrega revenda_id (isolamento por tenant).

create table revendas (
  id                 uuid primary key default gen_random_uuid(),
  nome               text not null,
  cnpj               text unique,
  plano              text not null default 'piloto',
  ativo              boolean not null default true,
  gestor7_subdominio text,                       -- ex.: automacao.gestor7.com.br
  criado_em          timestamptz not null default now()
);

-- Admins do Garimpo (William). Veem revendas, uso e custo. Nunca dados de clientes.
create table admins_garimpo (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  criado_em timestamptz not null default now()
);

-- Um usuário pertence a uma única revenda.
create table usuarios_revenda (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  revenda_id uuid not null references revendas(id) on delete cascade,
  papel      papel_revenda not null default 'vendedor',
  nome       text,
  email      text,
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now()
);
create index on usuarios_revenda (revenda_id);

-- Token do Gestor 7 por revenda: guardado no Supabase Vault, aqui só a referência.
create table integracoes_gestor7 (
  revenda_id      uuid primary key references revendas(id) on delete cascade,
  vault_secret_id uuid,                          -- vault.secrets.id
  ativo           boolean not null default false,
  ultima_sync_em  timestamptz,
  ultimo_erro     text
);

create table portfolio_itens (
  id                uuid primary key default gen_random_uuid(),
  revenda_id        uuid not null references revendas(id) on delete cascade,
  produto           text not null,
  descricao         text,
  preco_mensal      numeric(12,2),
  preco_implantacao numeric(12,2),
  sinais_de_venda   text,
  ativo             boolean not null default true,
  unique (revenda_id, produto)
);

create table clientes (
  id              uuid primary key default gen_random_uuid(),
  revenda_id      uuid not null references revendas(id) on delete cascade,
  id_externo      text,
  nome            text not null,
  cnpj            text,
  cidade          text,
  bairro          text,
  segmento        text,
  cliente_desde   date,
  valor_mensal    numeric(12,2),
  vendedor_id     uuid references usuarios_revenda(user_id) on delete set null,
  google_place_id text,
  google_place_confirmado boolean not null default false,
  criado_em       timestamptz not null default now(),
  unique (revenda_id, id_externo)
);
create index on clientes (revenda_id, vendedor_id);

-- produto = texto como veio da fonte; portfolio_item_id = vínculo com o portfólio (pode ficar nulo até mapear).
create table assinaturas (
  id                uuid primary key default gen_random_uuid(),
  revenda_id        uuid not null references revendas(id) on delete cascade,
  cliente_id        uuid not null references clientes(id) on delete cascade,
  portfolio_item_id uuid references portfolio_itens(id) on delete set null,
  produto           text not null,
  valor_mensal      numeric(12,2),
  desde             date,
  ativo             boolean not null default true,
  unique (cliente_id, produto)
);
create index on assinaturas (revenda_id);

create table sinais_publicos (
  id               uuid primary key default gen_random_uuid(),
  revenda_id       uuid not null references revendas(id) on delete cascade,
  cliente_id       uuid not null references clientes(id) on delete cascade,
  fonte            text not null default 'google' check (fonte in ('google')),
  nota             numeric(2,1),
  total_avaliacoes integer,
  avaliacoes       jsonb not null default '[]',
  coletado_em      timestamptz not null default now()
);
create index on sinais_publicos (cliente_id, coletado_em desc);

create table conversas (
  id           uuid primary key default gen_random_uuid(),
  revenda_id   uuid not null references revendas(id) on delete cascade,
  cliente_id   uuid not null references clientes(id) on delete cascade,
  origem       origem_conversa not null,
  id_externo   text not null,
  encerrado_em timestamptz,
  mensagens    jsonb not null default '[]',
  analisada_em timestamptz,
  unique (revenda_id, origem, id_externo)
);
create index on conversas (cliente_id, encerrado_em desc);

create table diagnosticos (
  id            uuid primary key default gen_random_uuid(),
  revenda_id    uuid not null references revendas(id) on delete cascade,
  cliente_id    uuid not null references clientes(id) on delete cascade,
  resumo        text not null,
  fontes_usadas text[] not null default '{}',
  gerado_em     timestamptz not null default now()
);
create index on diagnosticos (cliente_id, gerado_em desc);

-- portfolio_item_id obrigatório: a IA só pode sugerir o que está no portfólio (garantido por FK).
create table oportunidades (
  id                uuid primary key default gen_random_uuid(),
  revenda_id        uuid not null references revendas(id) on delete cascade,
  cliente_id        uuid not null references clientes(id) on delete cascade,
  diagnostico_id    uuid references diagnosticos(id) on delete set null,
  portfolio_item_id uuid not null references portfolio_itens(id),
  origem            origem_oportunidade not null,
  motivo            text not null,
  evidencia         text not null,
  urgencia          urgencia_nivel not null default 'baixa',
  mensagem_vendedor text not null,
  status            status_oportunidade not null default 'nova',
  vendedor_id       uuid references usuarios_revenda(user_id) on delete set null,
  valor_fechado     numeric(12,2),
  fechado_em        timestamptz,
  criado_em         timestamptz not null default now(),
  atualizado_em     timestamptz not null default now(),
  check (status <> 'fechou' or valor_fechado is not null)
);
-- Não duplicar: só uma oportunidade aberta por cliente + produto.
create unique index oportunidade_aberta_unica
  on oportunidades (cliente_id, portfolio_item_id)
  where status in ('nova', 'contatado');
create index on oportunidades (revenda_id, status, urgencia);
create index on oportunidades (vendedor_id, status);

create table alertas (
  id              uuid primary key default gen_random_uuid(),
  revenda_id      uuid not null references revendas(id) on delete cascade,
  oportunidade_id uuid not null references oportunidades(id) on delete cascade,
  canal           text not null check (canal in ('email', 'painel', 'whatsapp')),
  destino         text not null,
  enviado_em      timestamptz,
  erro            text,
  criado_em       timestamptz not null default now()
);

create table uso_ia (
  id             uuid primary key default gen_random_uuid(),
  revenda_id     uuid not null references revendas(id) on delete cascade,
  funcao         text not null,
  modelo         text,
  tokens_entrada integer not null default 0,
  tokens_saida   integer not null default 0,
  custo_estimado numeric(12,6) not null default 0,
  sucesso        boolean not null default true,
  erro           text,
  criado_em      timestamptz not null default now()
);
create index on uso_ia (revenda_id, criado_em);

create table uso_google (
  id             uuid primary key default gen_random_uuid(),
  revenda_id     uuid not null references revendas(id) on delete cascade,
  endpoint       text not null,
  chamadas       integer not null default 1,
  custo_estimado numeric(12,6) not null default 0,
  criado_em      timestamptz not null default now()
);
create index on uso_google (revenda_id, criado_em);

-- atualizado_em / fechado_em automáticos
create function tocar_oportunidade() returns trigger language plpgsql set search_path = public as $$
begin
  new.atualizado_em := now();
  if new.status = 'fechou' and old.status is distinct from 'fechou' then
    new.fechado_em := now();
  end if;
  return new;
end $$;
create trigger oportunidades_tocar before update on oportunidades
  for each row execute function tocar_oportunidade();
