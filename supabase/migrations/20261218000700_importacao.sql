-- Garimpo · Migração 7: importação manual (CSV da base) e vínculo produto → portfólio.
-- Tudo security invoker: a RLS do admin da revenda vale aqui também.

create extension if not exists unaccent with schema extensions;

create function privado.norm(t text) returns text
language sql immutable set search_path = extensions, public as $$
  select regexp_replace(lower(extensions.unaccent(coalesce(t, ''))), '\s+', ' ', 'g')
$$;
grant execute on function privado.norm(text) to authenticated;

-- Produtos vindos da fonte (CSV / Gestor 7) que ainda não foram ligados a um item do portfólio.
-- Enquanto não houver vínculo, a lacuna daquele produto fica errada: a tela de importação obriga a resolver.
create view produtos_sem_vinculo with (security_invoker = true) as
select revenda_id, produto, count(*) as clientes
from assinaturas
where ativo and portfolio_item_id is null
group by revenda_id, produto;
grant select on produtos_sem_vinculo to authenticated;

-- Importa linhas já lidas do CSV. Cada linha:
-- { id_externo?, nome, cnpj?, cidade?, bairro?, segmento?, cliente_desde? (AAAA-MM-DD), valor_mensal? (número),
--   vendedor_email?, produtos: ["PDV Colibri", "Qnow", ...] }
create function importar_base(p_linhas jsonb) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare
  v_revenda uuid := privado.revenda_atual();
  l jsonb;
  v_cliente uuid;
  v_novo boolean;
  v_chave text;
  v_produto text;
  v_item uuid;
  v_novos int := 0;
  v_atualizados int := 0;
  v_assin int := 0;
  v_erros jsonb := '[]';
  v_n int := 0;
begin
  if v_revenda is null or not privado.eh_admin_revenda() then
    raise exception 'Só o administrador da revenda pode importar a base.';
  end if;

  for l in select * from jsonb_array_elements(p_linhas) loop
    v_n := v_n + 1;
    if coalesce(trim(l->>'nome'), '') = '' then
      v_erros := v_erros || jsonb_build_object('linha', v_n, 'erro', 'Sem nome do cliente.');
      continue;
    end if;
    -- Chave estável: id externo > CNPJ (só dígitos) > nome normalizado.
    v_chave := coalesce(nullif(trim(l->>'id_externo'), ''),
                        nullif(regexp_replace(coalesce(l->>'cnpj', ''), '\D', '', 'g'), ''),
                        'NOME:' || privado.norm(l->>'nome'));

    insert into clientes (revenda_id, id_externo, nome, cnpj, cidade, bairro, segmento, cliente_desde, valor_mensal, vendedor_id)
    values (v_revenda, v_chave, trim(l->>'nome'), nullif(l->>'cnpj', ''), nullif(l->>'cidade', ''), nullif(l->>'bairro', ''),
            nullif(l->>'segmento', ''), nullif(l->>'cliente_desde', '')::date, nullif(l->>'valor_mensal', '')::numeric,
            (select user_id from usuarios_revenda where revenda_id = v_revenda and lower(email) = lower(l->>'vendedor_email')))
    on conflict (revenda_id, id_externo) do update set
      nome = excluded.nome,
      cnpj = coalesce(excluded.cnpj, clientes.cnpj),
      cidade = coalesce(excluded.cidade, clientes.cidade),
      bairro = coalesce(excluded.bairro, clientes.bairro),
      segmento = coalesce(excluded.segmento, clientes.segmento),
      cliente_desde = coalesce(excluded.cliente_desde, clientes.cliente_desde),
      valor_mensal = coalesce(excluded.valor_mensal, clientes.valor_mensal),
      vendedor_id = coalesce(excluded.vendedor_id, clientes.vendedor_id)
    returning id, (xmax = 0) into v_cliente, v_novo;

    if v_novo then v_novos := v_novos + 1; else v_atualizados := v_atualizados + 1; end if;

    for v_produto in select trim(p) from jsonb_array_elements_text(coalesce(l->'produtos', '[]')) p where trim(p) <> '' loop
      -- Vínculo automático por nome igual (sem acento/caixa) ou por vínculo já feito antes para o mesmo texto.
      select id into v_item from portfolio_itens
       where revenda_id = v_revenda and privado.norm(produto) = privado.norm(v_produto) limit 1;
      if v_item is null then
        select portfolio_item_id into v_item from assinaturas
         where revenda_id = v_revenda and privado.norm(produto) = privado.norm(v_produto) and portfolio_item_id is not null limit 1;
      end if;
      insert into assinaturas (revenda_id, cliente_id, portfolio_item_id, produto, ativo)
      values (v_revenda, v_cliente, v_item, v_produto, true)
      on conflict (cliente_id, produto) do update set ativo = true,
        portfolio_item_id = coalesce(assinaturas.portfolio_item_id, excluded.portfolio_item_id);
      v_assin := v_assin + 1;
    end loop;
  end loop;

  return jsonb_build_object(
    'clientes_novos', v_novos, 'clientes_atualizados', v_atualizados, 'assinaturas', v_assin, 'erros', v_erros,
    'produtos_sem_vinculo', coalesce((select jsonb_agg(jsonb_build_object('produto', produto, 'clientes', clientes))
                                      from produtos_sem_vinculo where revenda_id = v_revenda), '[]'));
end $$;

-- Liga um texto de produto da fonte a um item do portfólio (vale para todos os clientes e para importações futuras).
create function vincular_produto(p_produto text, p_item uuid) returns int
language plpgsql security invoker set search_path = public as $$
declare v int;
begin
  if not privado.eh_admin_revenda() then
    raise exception 'Só o administrador da revenda pode vincular produtos.';
  end if;
  if not exists (select 1 from portfolio_itens where id = p_item and revenda_id = privado.revenda_atual()) then
    raise exception 'Item de portfólio inválido.';
  end if;
  update assinaturas set portfolio_item_id = p_item
   where revenda_id = privado.revenda_atual() and privado.norm(produto) = privado.norm(p_produto) and portfolio_item_id is null;
  get diagnostics v = row_count;
  return v;
end $$;

revoke execute on function importar_base(jsonb), vincular_produto(text, uuid) from public, anon;
grant execute on function importar_base(jsonb), vincular_produto(text, uuid) to authenticated;
