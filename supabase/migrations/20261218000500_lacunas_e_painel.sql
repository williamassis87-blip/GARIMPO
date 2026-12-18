-- Garimpo · Migração 5: lacunas (sem IA) e funções do painel.
-- As mesmas funções servem o painel web e o servidor MCP: uma regra, um lugar.
-- Todas são security invoker, ou seja, a RLS do usuário logado vale aqui também.

-- Itens ativos do portfólio que o cliente não assina.
create view lacunas with (security_invoker = true) as
select c.revenda_id, c.id as cliente_id, c.nome as cliente_nome,
       p.id as portfolio_item_id, p.produto, p.preco_mensal
from clientes c
join portfolio_itens p on p.revenda_id = c.revenda_id and p.ativo
where not exists (
  select 1 from assinaturas a
  where a.cliente_id = c.id and a.ativo and a.portfolio_item_id = p.id
);

-- Tela "Hoje": quem ligar, urgentes primeiro.
create function ligacoes_de_hoje()
returns table (
  oportunidade_id uuid, cliente_id uuid, cliente_nome text, produto text,
  origem origem_oportunidade, urgencia urgencia_nivel, motivo text,
  evidencia text, mensagem_vendedor text, status status_oportunidade, criado_em timestamptz
)
language sql stable security invoker set search_path = public as $$
  select o.id, c.id, c.nome, p.produto, o.origem, o.urgencia, o.motivo,
         o.evidencia, o.mensagem_vendedor, o.status, o.criado_em
  from oportunidades o
  join clientes c on c.id = o.cliente_id
  join portfolio_itens p on p.id = o.portfolio_item_id
  where o.status in ('nova', 'contatado')
  order by case o.urgencia when 'alta' then 1 when 'media' then 2 else 3 end,
           (o.status = 'contatado'), o.criado_em
$$;

-- Ficha do cliente em um único JSON.
create function ficha_cliente(p_cliente uuid) returns jsonb
language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'cliente', to_jsonb(c),
    'assinaturas', coalesce((select jsonb_agg(to_jsonb(a)) from assinaturas a
                             where a.cliente_id = c.id and a.ativo), '[]'),
    'lacunas', coalesce((select jsonb_agg(jsonb_build_object('produto', l.produto, 'preco_mensal', l.preco_mensal))
                         from lacunas l where l.cliente_id = c.id), '[]'),
    'google', (select jsonb_build_object('nota', s.nota, 'total_avaliacoes', s.total_avaliacoes, 'coletado_em', s.coletado_em)
               from sinais_publicos s where s.cliente_id = c.id order by s.coletado_em desc limit 1),
    'ultimo_diagnostico', (select jsonb_build_object('resumo', d.resumo, 'gerado_em', d.gerado_em)
                           from diagnosticos d where d.cliente_id = c.id order by d.gerado_em desc limit 1),
    'oportunidades_abertas', coalesce((select jsonb_agg(jsonb_build_object(
                               'id', o.id, 'produto', p.produto, 'urgencia', o.urgencia, 'status', o.status))
                             from oportunidades o join portfolio_itens p on p.id = o.portfolio_item_id
                             where o.cliente_id = c.id and o.status in ('nova','contatado')), '[]')
  )
  from clientes c where c.id = p_cliente
$$;

-- Atualizar status (painel e MCP). Valor obrigatório ao fechar.
create function atualizar_oportunidade(p_id uuid, p_status status_oportunidade, p_valor numeric default null)
returns void language plpgsql security invoker set search_path = public as $$
begin
  if p_status = 'fechou' and p_valor is null then
    raise exception 'Informe o valor fechado.';
  end if;
  update oportunidades set status = p_status, valor_fechado = coalesce(p_valor, valor_fechado)
  where id = p_id;
  if not found then
    raise exception 'Oportunidade não encontrada.';
  end if;
end $$;

-- Métrica principal: R$ fechado por origem e mês (respeita RLS).
create view resultado_mensal with (security_invoker = true) as
select revenda_id, date_trunc('month', fechado_em)::date as mes, origem,
       count(*) as vendas, sum(valor_fechado) as valor_fechado
from oportunidades where status = 'fechou'
group by 1, 2, 3;

-- Admin do Garimpo: só agregados de uso e custo, nenhum dado de cliente.
create function admin_uso_por_revenda(p_desde date default date_trunc('month', now())::date)
returns table (revenda_id uuid, revenda text, ativo boolean, usuarios bigint, clientes bigint,
               custo_ia numeric, custo_google numeric, valor_fechado numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if not privado.eh_admin_garimpo() then
    raise exception 'Acesso negado.';
  end if;
  return query
  select r.id, r.nome, r.ativo,
    (select count(*) from usuarios_revenda u where u.revenda_id = r.id),
    (select count(*) from clientes c where c.revenda_id = r.id),
    coalesce((select sum(i.custo_estimado) from uso_ia i where i.revenda_id = r.id and i.criado_em >= p_desde), 0),
    coalesce((select sum(g.custo_estimado) from uso_google g where g.revenda_id = r.id and g.criado_em >= p_desde), 0),
    coalesce((select sum(o.valor_fechado) from oportunidades o where o.revenda_id = r.id
              and o.status = 'fechou' and o.fechado_em >= p_desde), 0)
  from revendas r order by r.nome;
end $$;

revoke execute on function admin_uso_por_revenda(date) from public, anon;
grant execute on function admin_uso_por_revenda(date) to authenticated;
revoke execute on function ligacoes_de_hoje(), ficha_cliente(uuid),
  atualizar_oportunidade(uuid, status_oportunidade, numeric) from public, anon;
grant execute on function ligacoes_de_hoje(), ficha_cliente(uuid),
  atualizar_oportunidade(uuid, status_oportunidade, numeric) to authenticated;
grant select on lacunas, resultado_mensal to authenticated;
