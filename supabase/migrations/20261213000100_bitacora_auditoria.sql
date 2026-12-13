-- Bitácora de auditoría: quién cambió qué, cuándo y con qué valores.
--
-- Hasta acá el sistema sabía que un precio valía 899 dólares, pero no quién lo
-- puso ni cuánto valía antes. Con cuentas personales del personal, esa pregunta
-- es la primera ante un precio mal cargado o un pedido que cambió de estado.
--
-- Un único disparador genérico registra INSERT, UPDATE y DELETE de las tablas
-- de negocio y de cuentas. Corre como `security definer` para poder escribir en
-- una tabla que nadie más puede tocar: ni el visitante, ni el administrador,
-- ni siquiera para corregirse. Es inalterable por diseño.
--
-- Idempotente: se puede volver a aplicar sin duplicar disparadores.

create table if not exists public.audit_log (
  id          bigserial primary key,
  -- auth.uid() del que hizo el cambio. NULL = la tienda pública (place_order)
  -- o una operación de mantenimiento con la clave de servicio.
  actor_id    uuid,
  actor_role  text not null default current_user,
  action      text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  table_name  text not null,
  row_id      text,
  old_data    jsonb,
  new_data    jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists audit_log_created_at_idx on public.audit_log (created_at desc);
create index if not exists audit_log_tabla_fila_idx on public.audit_log (table_name, row_id);

alter table public.audit_log enable row level security;

-- Solo lectura, solo administradores vigentes. No hay política de escritura:
-- los registros los inserta el disparador y nadie los edita.
drop policy if exists bitacora_lectura_admin on public.audit_log;
create policy bitacora_lectura_admin on public.audit_log
  for select to authenticated
  using (public.is_admin());

revoke all on table public.audit_log from anon, authenticated;
grant select on table public.audit_log to authenticated;
revoke all on sequence public.audit_log_id_seq from anon, authenticated;

create or replace function public.registrar_auditoria()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  anterior jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  nuevo    jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  fila     jsonb := coalesce(nuevo, anterior);
begin
  -- Un UPDATE que no cambia nada no es un hecho: no ensucia la bitácora.
  -- updated_at no cuenta: lo reescribe un disparador en cada guardado.
  if tg_op = 'UPDATE' and (anterior - 'updated_at') = (nuevo - 'updated_at') then
    return new;
  end if;

  insert into public.audit_log (actor_id, action, table_name, row_id, old_data, new_data)
  values (
    auth.uid(),
    tg_op,
    tg_table_name,
    coalesce(fila ->> 'id', fila ->> 'user_id', fila ->> 'key', fila ->> 'slug'),
    anterior,
    nuevo
  );

  return coalesce(new, old);
end;
$$;

revoke all on function public.registrar_auditoria() from public, anon, authenticated;

-- La bitácora no se reescribe. Ni la clave de servicio puede editar o borrar
-- un registro sin desactivar antes este disparador, y eso ya es un acto
-- deliberado de mantenimiento, no un descuido.
create or replace function public.bitacora_inalterable()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  raise exception 'La bitácora de auditoría no admite modificaciones ni borrados';
end;
$$;

drop trigger if exists bitacora_inalterable on public.audit_log;
create trigger bitacora_inalterable
  before update or delete on public.audit_log
  for each row execute function public.bitacora_inalterable();

do $$
declare
  tabla text;
begin
  foreach tabla in array array[
    'products', 'product_variants', 'categories', 'coupons', 'orders',
    'order_items', 'settings', 'shipping_zones', 'admin_users'
  ] loop
    execute format('drop trigger if exists auditoria on public.%I', tabla);
    execute format(
      'create trigger auditoria after insert or update or delete on public.%I
         for each row execute function public.registrar_auditoria()',
      tabla
    );
  end loop;
end;
$$;
