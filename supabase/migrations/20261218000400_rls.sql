-- Garimpo · Migração 4: Row Level Security
-- Princípios:
--  1. Toda tabela com RLS ligada. Sem política = sem acesso.
--  2. Usuário só enxerga a própria revenda (revenda_id = privado.revenda_atual()).
--  3. Vendedor só enxerga clientes atribuídos a ele; admin da revenda vê todos.
--  4. Admin do Garimpo vê revendas e custos. Nenhuma política lhe dá acesso a clientes.
--  5. Escrita de diagnósticos/oportunidades/sinais é feita só por Edge Functions (service_role).

do $$
declare t text;
begin
  foreach t in array array['revendas','admins_garimpo','usuarios_revenda','integracoes_gestor7',
    'portfolio_itens','clientes','assinaturas','sinais_publicos','conversas','diagnosticos',
    'oportunidades','alertas','uso_ia','uso_google']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- revendas ---------------------------------------------------------------
create policy revendas_ler on revendas for select to authenticated
  using (id = privado.revenda_atual() or privado.eh_admin_garimpo());
create policy revendas_admin_garimpo_inserir on revendas for insert to authenticated
  with check (privado.eh_admin_garimpo());
create policy revendas_admin_garimpo_alterar on revendas for update to authenticated
  using (privado.eh_admin_garimpo()) with check (privado.eh_admin_garimpo());
create policy revendas_admin_revenda_alterar on revendas for update to authenticated
  using (id = privado.revenda_atual() and privado.eh_admin_revenda())
  with check (id = privado.revenda_atual());

-- admins_garimpo: só o próprio registro (gestão via service_role) ----------
create policy admins_garimpo_ler_proprio on admins_garimpo for select to authenticated
  using (user_id = auth.uid());

-- usuarios_revenda -------------------------------------------------------
create policy usuarios_ler on usuarios_revenda for select to authenticated
  using (revenda_id = privado.revenda_atual()
         and (privado.eh_admin_revenda() or user_id = auth.uid()));
create policy usuarios_admin_escrever on usuarios_revenda for all to authenticated
  using (revenda_id = privado.revenda_atual() and privado.eh_admin_revenda())
  with check (revenda_id = privado.revenda_atual() and privado.eh_admin_revenda());

-- integracoes_gestor7 (o token fica no Vault, aqui só metadados) -----------
create policy integracao_admin on integracoes_gestor7 for all to authenticated
  using (revenda_id = privado.revenda_atual() and privado.eh_admin_revenda())
  with check (revenda_id = privado.revenda_atual() and privado.eh_admin_revenda());

-- portfolio_itens: toda a revenda lê; admin da revenda escreve -------------
create policy portfolio_ler on portfolio_itens for select to authenticated
  using (revenda_id = privado.revenda_atual());
create policy portfolio_admin_escrever on portfolio_itens for all to authenticated
  using (revenda_id = privado.revenda_atual() and privado.eh_admin_revenda())
  with check (revenda_id = privado.revenda_atual() and privado.eh_admin_revenda());

-- clientes ---------------------------------------------------------------
create policy clientes_ler on clientes for select to authenticated
  using (revenda_id = privado.revenda_atual()
         and (privado.eh_admin_revenda() or vendedor_id = auth.uid()));
create policy clientes_admin_escrever on clientes for all to authenticated
  using (revenda_id = privado.revenda_atual() and privado.eh_admin_revenda())
  with check (revenda_id = privado.revenda_atual() and privado.eh_admin_revenda());

-- tabelas filhas de cliente: leitura segue a visibilidade do cliente -------
do $$
declare t text;
begin
  foreach t in array array['assinaturas','sinais_publicos','conversas','diagnosticos']
  loop
    execute format($f$
      create policy %1$s_ler on public.%1$I for select to authenticated
        using (revenda_id = privado.revenda_atual() and privado.pode_ver_cliente(cliente_id))$f$, t);
  end loop;
end $$;

-- assinaturas e conversas: admin da revenda pode corrigir/colar manualmente
create policy assinaturas_admin_escrever on assinaturas for all to authenticated
  using (revenda_id = privado.revenda_atual() and privado.eh_admin_revenda())
  with check (revenda_id = privado.revenda_atual() and privado.eh_admin_revenda()
              and privado.pode_ver_cliente(cliente_id));
create policy conversas_admin_inserir on conversas for insert to authenticated
  with check (revenda_id = privado.revenda_atual() and privado.eh_admin_revenda()
              and origem = 'manual' and privado.pode_ver_cliente(cliente_id));

-- oportunidades: lê quem vê o cliente; atualiza só status e valor ---------
create policy oportunidades_ler on oportunidades for select to authenticated
  using (revenda_id = privado.revenda_atual() and privado.pode_ver_cliente(cliente_id));
create policy oportunidades_atualizar on oportunidades for update to authenticated
  using (revenda_id = privado.revenda_atual() and privado.pode_ver_cliente(cliente_id))
  with check (revenda_id = privado.revenda_atual() and privado.pode_ver_cliente(cliente_id));
revoke insert, update, delete on oportunidades from authenticated;
grant update (status, valor_fechado) on oportunidades to authenticated;

-- alertas: segue a oportunidade -------------------------------------------
create policy alertas_ler on alertas for select to authenticated
  using (revenda_id = privado.revenda_atual()
         and exists (select 1 from oportunidades o
                     where o.id = oportunidade_id and privado.pode_ver_cliente(o.cliente_id)));

-- uso e custo: admin da revenda (só a dela) e admin do Garimpo (todas) -----
create policy uso_ia_ler on uso_ia for select to authenticated
  using ((revenda_id = privado.revenda_atual() and privado.eh_admin_revenda())
         or privado.eh_admin_garimpo());
create policy uso_google_ler on uso_google for select to authenticated
  using ((revenda_id = privado.revenda_atual() and privado.eh_admin_revenda())
         or privado.eh_admin_garimpo());

-- somente leitura para tabelas escritas por Edge Functions
revoke insert, update, delete on sinais_publicos, diagnosticos, alertas, uso_ia, uso_google
  from authenticated;
