# ADR 016 — Bitácora de auditoría inalterable

Fecha: 2026-12-13. Estado: adoptada.

## Contexto
El RNF10 dejaba fuera «una bitácora de todas las acciones administrativas». Con
cuentas personales y retiro de acceso (ADR 010 y 011) el sistema sabía quién
podía cambiar un precio, pero no quién lo cambió ni cuánto valía antes. El
manual de seguridad de la cátedra exige además una bitácora alimentada por
disparadores en la lista de cotejo de la defensa.

## Decisión
Tabla `audit_log` con autor (`auth.uid()`), rol de conexión, acción, tabla,
fila, valores anteriores y nuevos en `jsonb`, y fecha. Un único disparador
genérico `registrar_auditoria()` (`security definer`, `search_path` fijo) en
products, product_variants, categories, coupons, orders, order_items, settings,
shipping_zones y admin_users.

- Solo lectura para administradores vigentes (`is_admin()`). Sin políticas de
  escritura: los registros los inserta el disparador.
- Un segundo disparador rechaza UPDATE y DELETE sobre la bitácora, también para
  el dueño de la base. Podarla exige desactivarlo a propósito.
- Un UPDATE que no cambia nada salvo `updated_at` no genera evento.
- Los pedidos de la tienda quedan con `actor_id` nulo: no hay cuenta de cliente.

No se agrega pantalla en el panel: la consulta se hace desde el editor SQL de
Supabase, y la tabla se expone en `types.ts` para una vista futura.

## Verificación
`node tests/database/pedidos.mjs`: autor y valores de un cambio de precio, sin
ruido en guardados vacíos, pedidos registrados, inalterabilidad y lectura
restringida. 16/16 comprobaciones el 13/12/2026.

## Aplicación
Aplicar `20261213000100_bitacora_auditoria.sql` en el editor SQL de Supabase.
Es idempotente y no depende de que el código nuevo esté publicado.
