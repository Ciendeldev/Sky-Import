'use server'

import { revalidatePath } from 'next/cache'
import { requireAdmin, requireModerator, emailForUsername, adminUsernameHint } from './auth'
import { hasSupabaseAdmin, supabaseAdmin, supabaseServer, supabasePasswordCheck } from '@/lib/supabase/server'
import { panelRole, passwordError, USERNAME_PATTERN, type PanelAccount } from './account-policy'
import type { ActionResult } from './actions'

const denied: ActionResult = { ok: false, error: 'No tenés permiso para realizar esta acción.' }
const unavailable: ActionResult = { ok: false, error: 'No se pudo completar la operación. Intentá nuevamente.' }

export async function listPanelAccounts(): Promise<PanelAccount[]> {
  await requireModerator()
  const service = supabaseAdmin()
  const { data, error } = await service.from('admin_users').select('user_id, username, full_name, revoked_at').order('created_at')
  // El mensaje que sube a la pantalla es siempre el mismo; el motivo concreto
  // va al registro del servidor, que es donde se puede leer sin filtrarlo.
  if (error) {
    console.error('[cuentas] admin_users:', error.message)
    throw new Error('No se pudieron cargar los usuarios.')
  }
  // UNA llamada a Auth, no una por usuario. Antes era N+1 contra un servicio
  // remoto: bastaba que una sola respondiera mal para que la pantalla entera
  // se cayera y el moderador se quedara sin poder gestionar a nadie.
  const lista = await service.auth.admin.listUsers({ page: 1, perPage: 200 })
  if (lista.error) {
    console.error('[cuentas] listUsers:', lista.error.message)
    throw new Error('No se pudieron cargar los usuarios.')
  }
  const roles = new Map(lista.data.users.map((u) => [u.id, panelRole(u.app_metadata)]))

  return (data ?? []).map((row) => ({
    userId: row.user_id,
    username: row.username,
    fullName: row.full_name,
    // Si a alguien no lo devolvió Auth se lo muestra como administrador, que es
    // el privilegio menor. La autorización real no sale de acá: cada acción
    // vuelve a leer el rol de Auth antes de tocar nada.
    role: roles.get(row.user_id) ?? 'admin',
    revokedAt: row.revoked_at,
  }))
}

export async function changeOwnPassword(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const session = await requireAdmin().catch(() => null)
  if (!session) return denied
  const current = String(form.get('current_password') ?? '')
  const password = String(form.get('new_password') ?? '')
  const confirmation = String(form.get('confirm_password') ?? '')
  const invalid = passwordError(password, confirmation)
  if (invalid) return { ok: false, error: invalid }
  if (!current || current.length > 128) return { ok: false, error: 'Ingresá tu contraseña actual.' }
  if (current === password) return { ok: false, error: 'Elegí una contraseña diferente de la actual.' }

  const verifier = supabasePasswordCheck()
  try {
    const verified = await verifier.auth.signInWithPassword({ email: session.email, password: current })
    if (verified.error || verified.data.user?.id !== session.userId) {
      return { ok: false, error: 'La contraseña actual no es correcta.' }
    }
    const client = await supabaseServer()
    const { error } = await client.auth.updateUser({ password })
    if (error) return { ok: false, error: 'No se pudo cambiar la contraseña. Probá con una clave más segura o volvé a iniciar sesión.' }
    return { ok: true, message: 'Contraseña actualizada.' }
  } catch {
    return unavailable
  } finally {
    // Se cierra solo la sesión temporal de comprobación, nunca la del navegador.
    await verifier.auth.signOut({ scope: 'local' }).catch(() => undefined)
  }
}

export async function createPanelAccount(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireModerator().catch(() => null)
  if (!actor) return denied
  if (!hasSupabaseAdmin) return unavailable

  const username = String(form.get('username') ?? '').trim().toLowerCase()
  const fullName = String(form.get('full_name') ?? '').trim()
  const password = String(form.get('password') ?? '')
  const invalid = passwordError(password, password)
  if (!USERNAME_PATTERN.test(username)) return { ok: false, error: 'Usuario: 3 a 32 caracteres; letras, números, punto, guion o guion bajo.' }
  if (!fullName || fullName.length > 100) return { ok: false, error: 'Completá el nombre, con un máximo de 100 caracteres.' }
  if (invalid) return { ok: false, error: invalid }
  if (username === adminUsernameHint.toLowerCase()) return { ok: false, error: 'Ese usuario ya existe.' }
  const email = emailForUsername(username)
  if (!email) return unavailable

  const service = supabaseAdmin()
  // Escapar "_" impide que ILIKE lo interprete como comodín.
  const existing = await service.from('admin_users').select('user_id').ilike('username', username.replace(/_/g, '\\_')).limit(1)
  if (existing.error) return unavailable
  if (existing.data?.length) return { ok: false, error: 'Ese usuario ya existe.' }
  const created = await service.auth.admin.createUser({
    email, password, email_confirm: true,
    user_metadata: { username, full_name: fullName },
    // El formulario jamás decide el rol; toda alta del panel es administrador.
    app_metadata: { panel_role: 'admin' },
  })
  if (created.error || !created.data.user) {
    return { ok: false, error: 'No se pudo crear el usuario. Revisá si ya existe o probá con una contraseña más segura.' }
  }
  const { error } = await service.from('admin_users').insert({
    user_id: created.data.user.id, username, full_name: fullName,
  })
  if (error) {
    // Compensación acotada: únicamente la identidad que acaba de crear esta llamada.
    await service.auth.admin.deleteUser(created.data.user.id)
    return unavailable
  }
  revalidatePath('/admin/configuracion')
  return { ok: true, message: 'Administrador creado. Ya puede ingresar con su usuario y contraseña.' }
}

export async function resetPanelPassword(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireModerator().catch(() => null)
  if (!actor) return denied
  if (!hasSupabaseAdmin) return unavailable
  const userId = String(form.get('user_id') ?? '')
  if (!/^[0-9a-f-]{36}$/i.test(userId) || userId === actor.userId) return denied
  const password = String(form.get('new_password') ?? '')
  const invalid = passwordError(password, String(form.get('confirm_password') ?? ''))
  if (invalid) return { ok: false, error: invalid }
  const service = supabaseAdmin()
  const member = await service.from('admin_users').select('user_id').eq('user_id', userId).maybeSingle()
  if (member.error || !member.data) return denied
  const target = await service.auth.admin.getUserById(userId)
  if (target.error || !target.data.user || panelRole(target.data.user.app_metadata) === 'moderator') return denied
  const { error } = await service.auth.admin.updateUserById(userId, { password })
  if (error) return { ok: false, error: 'No se pudo restablecer la contraseña. Probá con una clave más segura.' }
  return { ok: true, message: 'Contraseña restablecida.' }
}

/**
 * RETIRAR Y DEVOLVER EL ACCESO
 *
 * La contrapartida de crear usuarios. Sin esto, el panel solo sabía sumar
 * administradores: el día que alguien deja el local, el moderador no tenía
 * forma de cortarle la entrada sin pedir ayuda.
 *
 * No borra a nadie. Escribe una fecha en `revoked_at` y la saca. Eso conserva
 * el rastro de quién administró —los pedidos que tocó siguen teniendo dueño— y
 * deja la operación deshacer: equivocarse de fila no es una pérdida.
 *
 * Las mismas tres barreras que el resto de las operaciones privilegiadas, y
 * dos límites propios: nadie se revoca a sí mismo —el moderador quedaría fuera
 * de su propia tienda, sin nadie que pueda devolverle la entrada— y ningún
 * moderador puede ser revocado desde acá.
 */
export async function setPanelAccess(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireModerator().catch(() => null)
  if (!actor) return denied
  if (!hasSupabaseAdmin) return unavailable

  const userId = String(form.get('user_id') ?? '')
  if (!/^[0-9a-f-]{36}$/i.test(userId) || userId === actor.userId) return denied
  // Se exige la intención escrita. Deducirla por descarte haría que un campo
  // vacío o mal escrito ejecutara siempre una de las dos ramas por accidente.
  const intent = String(form.get('intent') ?? '')
  if (intent !== 'revoke' && intent !== 'restore') return denied
  const revoke = intent === 'revoke'

  const service = supabaseAdmin()
  const member = await service.from('admin_users').select('user_id, username').eq('user_id', userId).maybeSingle()
  if (member.error || !member.data) return denied
  // El rol se lee de Auth, que es donde vive de verdad; la fila del panel no autoriza.
  const target = await service.auth.admin.getUserById(userId)
  if (target.error || !target.data.user || panelRole(target.data.user.app_metadata) === 'moderator') return denied

  const { error } = await service
    .from('admin_users')
    .update({ revoked_at: revoke ? new Date().toISOString() : null })
    .eq('user_id', userId)
  if (error) return unavailable

  revalidatePath('/admin/configuracion')
  return {
    ok: true,
    message: revoke
      ? 'Se retiró el acceso de ' + member.data.username + '. Su contraseña ya no abre el panel.'
      : member.data.username + ' vuelve a tener acceso con su contraseña de siempre.',
  }
}

/**
 * BORRAR UNA CUENTA
 *
 * Lo que retirar el acceso no hace: la identidad se borra de Auth y, por la
 * clave foránea con `on delete cascade`, su fila de `admin_users` con ella. No
 * se deshace. Para alguien que se va y puede volver, lo indicado sigue siendo
 * retirar el acceso.
 *
 * El rastro no se pierde. El disparador de auditoría de `admin_users` anota el
 * borrado con los datos de la fila, la bitácora guarda `actor_id` sin clave
 * foránea —así que lo que esa persona hizo sigue registrado— y
 * `settings.updated_by` pasa a null en vez de impedir el borrado.
 *
 * Los mismos límites que retirar el acceso —nadie se borra a sí mismo ni borra
 * a un moderador— y uno más, igual que al borrar un pedido: hay que escribir el
 * nombre de usuario. Un clic en la fila equivocada no alcanza para perder una
 * cuenta.
 */
export async function deletePanelAccount(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireModerator().catch(() => null)
  if (!actor) return denied
  if (!hasSupabaseAdmin) return unavailable

  const userId = String(form.get('user_id') ?? '')
  if (!/^[0-9a-f-]{36}$/i.test(userId) || userId === actor.userId) return denied

  const service = supabaseAdmin()
  const member = await service.from('admin_users').select('user_id, username').eq('user_id', userId).maybeSingle()
  if (member.error || !member.data) return denied
  // El rol se lee de Auth, que es donde vive de verdad; la fila del panel no autoriza.
  const target = await service.auth.admin.getUserById(userId)
  if (target.error || !target.data.user || panelRole(target.data.user.app_metadata) === 'moderator') return denied

  const typed = String(form.get('confirm_username') ?? '').trim().toLowerCase()
  if (typed !== member.data.username.toLowerCase()) {
    return { ok: false, error: 'Escribí ' + member.data.username + ' para confirmar el borrado.' }
  }

  const { error } = await service.auth.admin.deleteUser(userId)
  if (error) {
    console.error('[cuentas] deleteUser:', error.message)
    return unavailable
  }

  revalidatePath('/admin/configuracion')
  return { ok: true, message: 'Se borró la cuenta de ' + member.data.username + '. Ya no puede entrar y su usuario queda libre.' }
}
