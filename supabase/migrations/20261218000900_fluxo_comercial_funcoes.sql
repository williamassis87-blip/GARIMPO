-- Garimpo · Migração 9: funções e índices que passam a considerar "negociacao" como status aberto.
-- (Separada da 8 porque um valor novo de enum só pode ser usado depois do commit.)

alter table oportunidades add column if not exists motivo_perda text;
grant update (motivo_perda) on oportunidades to authenticated;

-- Não duplicar: negociação também conta como oportunidade aberta.
drop index if exists oportunidade_aberta_unica;
create unique index oportunidade_aberta_unica
  on oportunidades (cliente_id, portfolio_item_id)
  where status in ('nova', 'contatado', 'negociacao');

-- Atualizar status: agora aceita motivo da perda. Mesma regra de antes para "fechou".
drop function if exists atualizar_oportunidade(uuid, status_oportunidade, numeric);
create function atualizar_oportunidade(p_id uuid, p_status status_oportunidade, p_valor numeric default null, p_motivo text default null)
returns void language plpgsql security invoker set search_path = public as $$
begin
  if p_status = 'fechou' and p_valor is null then
    raise exception 'Informe o valor fechado.';
  end if;
  update oportunidades set
    status = p_status,
    valor_fechado = case when p_status = 'fechou' then p_valor else valor_fechado end,
    motivo_perda = case when p_status = 'perdida' then nullif(trim(p_motivo), '') else motivo_perda end
  where id = p_id;
  if not found then
    raise exception 'Oportunidade não encontrada.';
  end if;
end $$;
revoke execute on function atualizar_oportunidade(uuid, status_oportunidade, numeric, text) from public, anon;
grant execute on function atualizar_oportunidade(uuid, status_oportunidade, numeric, text) to authenticated;

drop function if exists ligacoes_de_hoje();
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
  where o.status in ('nova', 'contatado', 'negociacao')
  order by case o.urgencia when 'alta' then 1 when 'media' then 2 else 3 end,
           (o.status <> 'nova'), o.criado_em
$$;
revoke execute on function ligacoes_de_hoje() from public, anon;
grant execute on function ligacoes_de_hoje() to authenticated;

create or replace function ficha_cliente(p_cliente uuid) returns jsonb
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
                             where o.cliente_id = c.id and o.status in ('nova','contatado','negociacao')), '[]')
  )
  from clientes c where c.id = p_cliente
$$;

-- View de relatório: mesmas colunas de antes + detalhes no fim (create or replace só permite acrescentar).
create or replace view relatorio_oportunidades with (security_invoker = true) as
select o.id, o.revenda_id, o.cliente_id, c.nome as cliente, c.segmento, c.cidade,
       p.produto, o.origem, o.urgencia, o.status,
       o.vendedor_id, coalesce(u.nome, 'Sem vendedor') as vendedor,
       o.valor_fechado,
       p.preco_mensal * 12 + coalesce(p.preco_implantacao, 0) as valor_potencial,
       o.criado_em,
       (select min(e.criado_em) from oportunidade_eventos e
         where e.oportunidade_id = o.id and e.status_para = 'contatado') as contatado_em,
       o.fechado_em,
       (select min(e.criado_em) from oportunidade_eventos e
         where e.oportunidade_id = o.id and e.status_para = 'perdida') as perdido_em,
       o.motivo, o.evidencia, o.mensagem_vendedor,
       p.preco_mensal, p.preco_implantacao,
       o.motivo_perda, o.atualizado_em
from oportunidades o
join clientes c on c.id = o.cliente_id
join portfolio_itens p on p.id = o.portfolio_item_id
left join usuarios_revenda u on u.user_id = o.vendedor_id;
