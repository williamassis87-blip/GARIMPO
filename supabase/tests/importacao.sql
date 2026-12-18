-- Teste da importação manual. Roda depois de seed.sql (banco descartável).
\set ON_ERROR_STOP 1
begin;
insert into auth.users values ('00000000-0000-0000-0000-0000000000d1','adm@demo'),('00000000-0000-0000-0000-0000000000d2','vend@demo');
insert into usuarios_revenda (user_id, revenda_id, papel, email)
select '00000000-0000-0000-0000-0000000000d1'::uuid, id, 'admin'::papel_revenda, 'adm@demo' from revendas where cnpj = '00.000.000/0001-00'
union all select '00000000-0000-0000-0000-0000000000d2'::uuid, id, 'vendedor', 'vend@demo' from revendas where cnpj = '00.000.000/0001-00';
create function pg_temp.checar(c boolean, m text) returns void language plpgsql as $$
begin if not coalesce(c,false) then raise exception 'FALHOU: %', m; end if; raise notice 'ok: %', m; end $$;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d2';
do $$ begin
  perform importar_base('[{"nome":"X"}]');
  raise exception 'vendedor importou';
exception when others then
  if sqlerrm = 'vendedor importou' then raise; end if;
  raise notice 'ok: vendedor não importa (%)', sqlerrm;
end $$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d1';
create temp table r1 as select importar_base('[
  {"nome":"Bar Novo","cnpj":"11.222.333/0001-44","cidade":"São Paulo","valor_mensal":"350.5","cliente_desde":"2023-05-10",
   "vendedor_email":"VEND@demo","produtos":["pdv colibri","QNOW","Colibri Totem v2"]},
  {"nome":"","produtos":[]},
  {"nome":"Cantina Bella Nonna Atualizada","id_externo":"DEMO-001","produtos":["Colibri Totem v2"]}
]'::jsonb) as r;
select pg_temp.checar((select (r->>'clientes_novos')::int from r1) = 1, '1 cliente novo');
select pg_temp.checar((select (r->>'clientes_atualizados')::int from r1) = 1, '1 cliente atualizado (DEMO-001)');
select pg_temp.checar((select jsonb_array_length(r->'erros') from r1) = 1, 'linha sem nome vira erro');
select pg_temp.checar((select count(*) from assinaturas a join clientes c on c.id=a.cliente_id where c.nome='Bar Novo' and a.portfolio_item_id is not null) = 2, 'pdv/qnow vinculados por nome sem caixa');
select pg_temp.checar((select vendedor_id from clientes where nome='Bar Novo') = '00000000-0000-0000-0000-0000000000d2', 'vendedor por e-mail');
select pg_temp.checar(exists(select 1 from produtos_sem_vinculo where produto='Colibri Totem v2' and clientes=2), 'totem v2 sem vínculo em 2 clientes');
-- Reimportar não duplica
select importar_base('[{"nome":"Bar Novo","cnpj":"11222333000144","produtos":["QNOW"]}]');
select pg_temp.checar((select count(*) from clientes where nome='Bar Novo') = 1, 'reimportar por CNPJ não duplica');
-- Vincular resolve para todos
select pg_temp.checar(vincular_produto('colibri totem V2', (select id from portfolio_itens where produto='Totem de autoatendimento')) = 2, 'vínculo aplicado a 2 assinaturas');
select pg_temp.checar(not exists(select 1 from produtos_sem_vinculo where produto='Colibri Totem v2'), 'sem pendência após vínculo');
select pg_temp.checar(not exists(select 1 from lacunas l join clientes c on c.id=l.cliente_id where c.nome='Bar Novo' and l.produto='Totem de autoatendimento'), 'lacuna some após vínculo');
-- Importação futura usa o vínculo já feito
select importar_base('[{"nome":"Outro Bar","produtos":["COLIBRI TOTEM V2"]}]');
select pg_temp.checar((select a.portfolio_item_id is not null from assinaturas a join clientes c on c.id=a.cliente_id where c.nome='Outro Bar'), 'vínculo lembrado na próxima importação');
rollback;
