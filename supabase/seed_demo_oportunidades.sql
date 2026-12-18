-- Garimpo · Oportunidades FICTÍCIAS com histórico de 6 meses, só para demonstrar painel e relatórios.
-- Depende de seed.sql e dos usuários de demonstração (ver docs/PLANO.md). Idempotente.
set garimpo.carga = 'on';

delete from oportunidades o using revendas r
where o.revenda_id = r.id and r.cnpj = '00.000.000/0001-00';

with base as (
  select l.revenda_id, l.cliente_id, l.portfolio_item_id, l.produto,
         substr(c.id_externo, 6)::int as n, c.vendedor_id,
         row_number() over (partition by l.cliente_id order by l.produto) as k
  from lacunas l join clientes c on c.id = l.cliente_id
  join revendas r on r.id = l.revenda_id and r.cnpj = '00.000.000/0001-00'
), sel as (
  select *, row_number() over (order by n, k) as i from base where k <= 3
), dados as (
  select s.*,
    case when i % 10 in (0,1,2) then 'fechou' when i % 10 in (3,4) then 'perdida'
         when i % 10 in (5,6) then 'contatado' else 'nova' end::status_oportunidade as st,
    case when i % 7 = 0 then 'suporte' when i % 4 = 0 then 'publico' else 'base' end::origem_oportunidade as org,
    case when i % 7 = 0 or i % 9 = 0 then 'alta' when i % 3 = 0 then 'media' else 'baixa' end::urgencia_nivel as urg,
    now() - make_interval(days => (((i * 37) % 175) + 5)::int) as criado
  from sel s
)
insert into oportunidades (revenda_id, cliente_id, portfolio_item_id, origem, motivo, evidencia, urgencia,
                           mensagem_vendedor, status, vendedor_id, valor_fechado, fechado_em, criado_em, atualizado_em)
select d.revenda_id, d.cliente_id, d.portfolio_item_id, d.org,
  case d.org when 'suporte' then 'Pediu ao suporte algo que ' || d.produto || ' resolve.'
             when 'publico' then 'Avaliações recentes no Google apontam a dor que ' || d.produto || ' resolve.'
             else 'Cliente não tem ' || d.produto || '.' end,
  '[FICTÍCIO] ' || case d.org when 'suporte' then 'Trecho de chamado de demonstração.'
                              when 'publico' then 'Trecho de avaliação de demonstração.'
                              else 'Dado da base: produto não assinado.' end,
  d.urg,
  'Ligar e oferecer ' || d.produto || '.',
  d.st, d.vendedor_id,
  case when d.st = 'fechou' then p.preco_mensal * 12 + coalesce(p.preco_implantacao, 0) end,
  case when d.st = 'fechou' then least(now(), d.criado + make_interval(days => ((d.i % 20) + 3)::int)) end,
  d.criado, d.criado
from dados d join portfolio_itens p on p.id = d.portfolio_item_id;

-- Histórico: criação, contato e desfecho com datas coerentes.
insert into oportunidade_eventos (revenda_id, oportunidade_id, status_de, status_para, criado_em)
select revenda_id, id, null, 'nova', criado_em from oportunidades o
where exists (select 1 from revendas r where r.id = o.revenda_id and r.cnpj = '00.000.000/0001-00');

insert into oportunidade_eventos (revenda_id, oportunidade_id, status_de, status_para, criado_em)
select revenda_id, id, 'nova', 'contatado',
       least(now(), criado_em + make_interval(days => (abs(hashtext(id::text)) % 5) + 1))
from oportunidades o
where status in ('contatado', 'fechou', 'perdida')
  and exists (select 1 from revendas r where r.id = o.revenda_id and r.cnpj = '00.000.000/0001-00');

insert into oportunidade_eventos (revenda_id, oportunidade_id, status_de, status_para, criado_em)
select revenda_id, id, 'contatado', status,
       coalesce(fechado_em, least(now(), criado_em + make_interval(days => (abs(hashtext(id::text)) % 15) + 7)))
from oportunidades o
where status in ('fechou', 'perdida')
  and exists (select 1 from revendas r where r.id = o.revenda_id and r.cnpj = '00.000.000/0001-00');

-- Custos de IA fictícios para o ROI.
delete from uso_ia u using revendas r where u.revenda_id = r.id and r.cnpj = '00.000.000/0001-00';
insert into uso_ia (revenda_id, funcao, modelo, tokens_entrada, tokens_saida, custo_estimado, criado_em)
select r.id, 'diagnosticar-cliente', 'demo', 3000, 600, 0.02, now() - make_interval(days => g)
from revendas r, generate_series(1, 180, 2) g where r.cnpj = '00.000.000/0001-00';

reset garimpo.carga;
