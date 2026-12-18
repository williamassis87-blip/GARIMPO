-- Garimpo · Migração 3: funções auxiliares de acesso (usadas nas políticas RLS)
-- security definer + search_path fixo para não cair em recursão de RLS.

create schema if not exists privado;

create function privado.revenda_atual() returns uuid
language sql stable security definer set search_path = public as $$
  select revenda_id from usuarios_revenda
  where user_id = auth.uid() and ativo
$$;

create function privado.eh_admin_revenda() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from usuarios_revenda
                 where user_id = auth.uid() and ativo and papel = 'admin')
$$;

create function privado.eh_admin_garimpo() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins_garimpo where user_id = auth.uid())
$$;

-- Vendedor: só clientes atribuídos a ele. Admin da revenda: todos da revenda.
create function privado.pode_ver_cliente(p_cliente uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from clientes c
    join usuarios_revenda u on u.user_id = auth.uid() and u.ativo
    where c.id = p_cliente
      and c.revenda_id = u.revenda_id
      and (u.papel = 'admin' or c.vendedor_id = u.user_id)
  )
$$;

revoke all on schema privado from public;
grant usage on schema privado to authenticated;
grant execute on all functions in schema privado to authenticated;
