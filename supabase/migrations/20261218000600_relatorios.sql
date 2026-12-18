-- Garimpo · Migração 6: histórico de status e base dos relatórios.

-- Cada mudança de status vira um evento com data (mede funil e tempo até contato/fechamento).
create table oportunidade_eventos (
  id              uuid primary key default gen_random_uuid(),
  revenda_id      uuid not null references revendas(id) on delete cascade,
  oportunidade_id uuid not null references oportunidades(id) on delete cascade,
  status_de       status_oportunidade,
  status_para     status_oportunidade not null,
  user_id         uuid,
  criado_em       timestamptz not null default now()
);
create index on oportunidade_eventos (oportunidade_id, criado_em);
create index on oportunidade_eventos (revenda_id, criado_em);

alter table oportunidade_eventos enable row level security;
alter table oportunidade_eventos force row level security;
revoke all on oportunidade_eventos from anon;
revoke insert, update, delete on oportunidade_eventos from authenticated;
create policy eventos_ler on oportunidade_eventos for select to authenticated
  using (revenda_id = privado.revenda_atual()
         and exists (select 1 from oportunidades o
                     where o.id = oportunidade_id and privado.pode_ver_cliente(o.cliente_id)));

-- Grava o evento automaticamente. Desligável em carga de dados (set garimpo.carga = 'on').
create function privado.registrar_evento() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('garimpo.carga', true), '') = 'on' then
    return new;
  end if;
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into oportunidade_eventos (revenda_id, oportunidade_id, status_de, status_para, user_id)
    values (new.revenda_id, new.id, case when tg_op = 'UPDATE' then old.status end, new.status, auth.uid());
  end if;
  return new;
end $$;
revoke execute on function privado.registrar_evento() from public, authenticated;
create trigger oportunidades_evento after insert or update of status on oportunidades
  for each row execute function privado.registrar_evento();

-- Uma linha por oportunidade com tudo que os relatórios precisam. RLS do usuário se aplica.
create view relatorio_oportunidades with (security_invoker = true) as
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
         where e.oportunidade_id = o.id and e.status_para = 'perdida') as perdido_em
from oportunidades o
join clientes c on c.id = o.cliente_id
join portfolio_itens p on p.id = o.portfolio_item_id
left join usuarios_revenda u on u.user_id = o.vendedor_id;

grant select on relatorio_oportunidades to authenticated;
