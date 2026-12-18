-- Teste de isolamento RLS. Roda em banco local descartável (ver docs/PLANO.md).
-- Falha com exceção se alguma regra vazar.
\set ON_ERROR_STOP 1
begin;
insert into auth.users values
 ('00000000-0000-0000-0000-0000000000a1','adminA@x'),('00000000-0000-0000-0000-0000000000a2','vendA1@x'),
 ('00000000-0000-0000-0000-0000000000a3','vendA2@x'),('00000000-0000-0000-0000-0000000000b1','adminB@x'),
 ('00000000-0000-0000-0000-0000000000f1','william@x');
insert into revendas (id,nome) values ('10000000-0000-0000-0000-00000000000a','Revenda A'),('10000000-0000-0000-0000-00000000000b','Revenda B');
insert into admins_garimpo values ('00000000-0000-0000-0000-0000000000f1');
insert into usuarios_revenda (user_id,revenda_id,papel) values
 ('00000000-0000-0000-0000-0000000000a1','10000000-0000-0000-0000-00000000000a','admin'),
 ('00000000-0000-0000-0000-0000000000a2','10000000-0000-0000-0000-00000000000a','vendedor'),
 ('00000000-0000-0000-0000-0000000000a3','10000000-0000-0000-0000-00000000000a','vendedor'),
 ('00000000-0000-0000-0000-0000000000b1','10000000-0000-0000-0000-00000000000b','admin');
insert into portfolio_itens (id,revenda_id,produto) values
 ('20000000-0000-0000-0000-00000000000a','10000000-0000-0000-0000-00000000000a','Qnow'),
 ('20000000-0000-0000-0000-00000000000b','10000000-0000-0000-0000-00000000000b','Qnow');
insert into clientes (id,revenda_id,nome,vendedor_id) values
 ('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-00000000000a','Cli A1','00000000-0000-0000-0000-0000000000a2'),
 ('30000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-00000000000a','Cli A2','00000000-0000-0000-0000-0000000000a3'),
 ('30000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-00000000000b','Cli B1',null);
insert into oportunidades (id,revenda_id,cliente_id,portfolio_item_id,origem,motivo,evidencia,mensagem_vendedor) values
 ('40000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-00000000000a','30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a','base','m','e','msg'),
 ('40000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-00000000000b','30000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-00000000000b','base','m','e','msg');
insert into uso_ia (revenda_id,funcao,custo_estimado) values ('10000000-0000-0000-0000-00000000000a','diagnosticar-cliente',0.01);

create function pg_temp.checar(cond boolean, msg text) returns void language plpgsql as $$
begin if not cond then raise exception 'FALHOU: %', msg; end if; raise notice 'ok: %', msg; end $$;

set local role authenticated;

-- Admin da revenda A
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select pg_temp.checar((select count(*) from clientes)=2, 'admin A vê 2 clientes da A');
select pg_temp.checar((select count(*) from revendas)=1, 'admin A vê só a própria revenda');
select pg_temp.checar((select count(*) from lacunas)=2, 'admin A vê lacunas só da A');

-- Vendedor A1
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a2';
select pg_temp.checar((select count(*) from clientes)=1, 'vendedor A1 vê só o cliente dele');
select pg_temp.checar((select count(*) from ligacoes_de_hoje())=1, 'vendedor A1 tem 1 ligação');
select pg_temp.checar((select count(*) from uso_ia)=0, 'vendedor não vê custos');
select atualizar_oportunidade('40000000-0000-0000-0000-000000000001','fechou',890);
select pg_temp.checar((select count(*) from resultado_mensal)=1, 'venda fechada aparece no resultado');

-- Vendedor A2 não consegue mexer na oportunidade do A1
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a3';
select pg_temp.checar((select count(*) from oportunidades)=0, 'vendedor A2 não vê oportunidade do A1');
select pg_temp.checar(ficha_cliente('30000000-0000-0000-0000-000000000001') is null, 'A2 não abre ficha do cliente do A1');

-- Admin B não vê nada da A
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
select pg_temp.checar((select count(*) from clientes)=1, 'admin B vê só cliente da B');
select pg_temp.checar((select count(*) from oportunidades where revenda_id='10000000-0000-0000-0000-00000000000a')=0, 'admin B não vê oportunidades da A');

-- Admin do Garimpo: vê revendas e custo, nenhum cliente
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
select pg_temp.checar((select count(*) from revendas)=2, 'admin Garimpo vê 2 revendas');
select pg_temp.checar((select count(*) from clientes)=0, 'admin Garimpo NÃO vê clientes');
select pg_temp.checar((select count(*) from oportunidades)=0, 'admin Garimpo NÃO vê oportunidades');
select pg_temp.checar((select sum(custo_ia) from admin_uso_por_revenda())=0.01, 'admin Garimpo vê custo agregado');
rollback;
