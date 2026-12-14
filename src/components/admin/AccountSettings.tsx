'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { changeOwnPassword, createPanelAccount, deletePanelAccount, resetPanelPassword, setPanelAccess } from '@/lib/admin/account-actions'
import type { PanelAccount } from '@/lib/admin/account-policy'
import type { ActionResult } from '@/lib/admin/actions'

type AccountAction = (prev: ActionResult | null, form: FormData) => Promise<ActionResult>

function Submit({ children, busy }: { children: React.ReactNode; busy: string }) {
  const { pending } = useFormStatus()
  return <button className="a-btn a-btn--solid" type="submit" disabled={pending}>{pending ? busy : children}</button>
}

function AccountForm({ action, children, label }: { action: AccountAction; children: React.ReactNode; label: string }) {
  const [state, formAction] = useActionState(action, null)
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => { if (state?.ok) form.current?.reset() }, [state])
  return (
    <form ref={form} action={formAction} aria-label={label}>
      {children}
      {state && <p className={'a-note mt-4 ' + (state.ok ? 'a-note--ok' : 'a-note--error')} role={state.ok ? 'status' : 'alert'}>{state.message ?? state.error}</p>}
    </form>
  )
}

function PasswordField({ id, name, label, current = false }: { id: string; name: string; label: string; current?: boolean }) {
  return <div>
    <label className="a-label" htmlFor={id}>{label}</label>
    <input id={id} name={name} type="password" className="a-field" autoComplete={current ? 'current-password' : 'new-password'} minLength={current ? undefined : 12} maxLength={128} required />
  </div>
}

export function AccountSectionTitle({ title, type, count }: { title: string; type: 'lock' | 'users' | 'profile'; count?: number }) {
  return <header className="a-account-heading">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      {type === 'lock' ? <><rect x="5" y="10" width="14" height="11" rx="1" /><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" /></> :
        <><circle cx="10" cy="7" r="3" /><path d="M4 21v-3a6 6 0 0 1 12 0v3" />{type === 'users' && <path d="M17 4a3 3 0 0 1 0 6M20 21v-3a6 6 0 0 0-3-5" />}</>}
    </svg>
    <h2>{title}</h2>
    {count !== undefined && <span className="a-account-count a-num">{count}</span>}
  </header>
}

export function OwnPasswordForm() {
  return <section className="a-panel a-account-section" aria-label="Cambiar contraseña">
    <AccountSectionTitle title="Cambiar contraseña" type="lock" />
    <div className="a-account-body">
      <AccountForm action={changeOwnPassword} label="Cambiar mi contraseña">
        <div className="a-grid a-grid--3">
          <PasswordField id="current-password" name="current_password" label="Contraseña actual" current />
          <PasswordField id="new-password" name="new_password" label="Nueva contraseña" />
          <PasswordField id="confirm-password" name="confirm_password" label="Repetir contraseña" />
        </div>
        <div className="a-account-footer">
          <p className="a-hint">Usá una frase de 12 caracteres o más que no uses en otro sitio.</p>
          <Submit busy="Cambiando…">Cambiar contraseña</Submit>
        </div>
      </AccountForm>
    </div>
  </section>
}

/** Qué se está haciendo sobre qué cuenta. Una sola a la vez: dos formularios
 *  abiertos con dos mensajes distintos se leen mal y se confunden. */
type Task = { account: PanelAccount; mode: 'reset' | 'revoke' | 'restore' | 'delete' }

function DeleteSubmit({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus()
  return <button className="a-btn a-btn--danger" type="submit" disabled={disabled || pending}>
    {pending ? 'Borrando…' : 'Borrar definitivamente'}</button>
}

/**
 * Borrar no se deshace, así que pide escribir el usuario, como al borrar un
 * pedido. Al terminar queda solo el aviso: la fila ya no existe y un segundo
 * envío no tendría a quién borrar.
 */
function DeleteAccount({ account, onClose }: { account: PanelAccount; onClose: () => void }) {
  const [state, formAction] = useActionState(deletePanelAccount, null)
  const [typed, setTyped] = useState('')
  if (state?.ok) return <div className="a-account-footer">
    <p className="a-note a-note--ok" role="status">{state.message}</p>
    <button type="button" className="a-btn" onClick={onClose}>Cerrar</button>
  </div>
  const coincide = typed.trim().toLowerCase() === account.username.toLowerCase()
  return <>
    <h3 className="a-account-subtitle">Borrar la cuenta de {account.username}</h3>
    <form action={formAction} aria-label={'Borrar la cuenta de ' + account.username}>
      <input type="hidden" name="user_id" value={account.userId} />
      <div className="a-grid a-grid--2">
        <div>
          <label className="a-label" htmlFor="delete-confirm">Escribí {account.username} para confirmar</label>
          <input id="delete-confirm" name="confirm_username" className="a-field a-num" value={typed} onChange={e => setTyped(e.target.value)}
            autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={32} required />
        </div>
      </div>
      <div className="a-account-footer">
        <p className="a-hint">Se borra para siempre: el usuario y su contraseña dejan de existir y no hay forma de recuperarlos. Lo que hizo en la tienda queda en la bitácora. Si solo querés que no entre, usá Retirar acceso.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="a-btn" onClick={onClose}>Cancelar</button>
          <DeleteSubmit disabled={!coincide} />
        </div>
      </div>
      {state && !state.ok && <p className="a-note a-note--error mt-4" role="alert">{state.error}</p>}
    </form>
  </>
}

export function UserManagement({ accounts, currentUserId }: { accounts: PanelAccount[]; currentUserId: string }) {
  const [task, setTask] = useState<Task | null>(null)
  const activos = accounts.filter(a => !a.revokedAt).length
  // Un moderador no se gestiona a sí mismo ni a otro moderador desde acá:
  // revocarse dejaría la tienda sin nadie que pueda devolver el acceso.
  const gestionable = (a: PanelAccount) => a.role === 'admin' && a.userId !== currentUserId

  return <section className="a-panel a-account-section" aria-label="Gestión de usuarios">
    <AccountSectionTitle title="Gestión de usuarios" type="users" count={accounts.length} />
    <p className="a-hint a-users-scroll-hint">Deslizá la tabla para ver roles y acciones.</p>
    <div className="a-scroll" tabIndex={0} role="region" aria-label="Cuentas del panel">
      <table className="a-table a-users-table">
        <caption className="sr-only">Usuarios con acceso al panel: {activos} activos de {accounts.length}</caption>
        <thead><tr><th scope="col">Usuario</th><th scope="col">Nombre completo</th><th scope="col">Rol</th><th scope="col">Estado</th><th scope="col">Acciones</th></tr></thead>
        <tbody>{accounts.map(account => <tr key={account.userId} className={account.revokedAt ? 'a-user-row--off' : undefined}>
          <td className="a-num">{account.username}{account.userId === currentUserId && <span className="a-hint"> · Vos</span>}</td>
          <td>{account.fullName ?? '—'}</td>
          <td>{account.role === 'moderator' ? 'Moderador' : 'Administrador'}</td>
          <td>{account.revokedAt
            ? <span className="a-tag a-tag--stop">Sin acceso</span>
            : <span className="a-tag a-tag--ok">Activo</span>}</td>
          <td>{gestionable(account) ? <div className="a-row-actions">
            <button type="button" className="a-btn" onClick={() => setTask({ account, mode: 'reset' })}
              aria-label={'Restablecer contraseña de ' + account.username}
              aria-expanded={task?.account.userId === account.userId && task.mode === 'reset'}>Restablecer clave</button>
            <button type="button" className="a-btn" onClick={() => setTask({ account, mode: account.revokedAt ? 'restore' : 'revoke' })}
              aria-label={(account.revokedAt ? 'Devolver el acceso a ' : 'Retirar el acceso a ') + account.username}
              aria-expanded={task?.account.userId === account.userId && (task.mode === 'revoke' || task.mode === 'restore')}>
              {account.revokedAt ? 'Devolver acceso' : 'Retirar acceso'}</button>
            <button type="button" className="a-btn a-btn--danger" onClick={() => setTask({ account, mode: 'delete' })}
              aria-label={'Borrar la cuenta de ' + account.username}
              aria-expanded={task?.account.userId === account.userId && task.mode === 'delete'}>Borrar</button>
          </div> : <span className="a-hint">—</span>}</td>
        </tr>)}</tbody>
      </table>
    </div>

    {task && <div className="a-account-body a-account-divider" key={task.account.userId + task.mode}>
      {task.mode === 'delete' ? <DeleteAccount account={task.account} onClose={() => setTask(null)} /> : task.mode === 'reset' ? <>
        <h3 className="a-account-subtitle">Restablecer contraseña de {task.account.username}</h3>
        <AccountForm action={resetPanelPassword} label={'Restablecer contraseña de ' + task.account.username}>
          <input type="hidden" name="user_id" value={task.account.userId} />
          <div className="a-grid a-grid--2">
            <PasswordField id="reset-password" name="new_password" label="Nueva contraseña" />
            <PasswordField id="reset-confirm" name="confirm_password" label="Repetir contraseña" />
          </div>
          <div className="a-account-footer">
            <p className="a-hint">La contraseña anterior dejará de servir para iniciar sesión.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="a-btn" onClick={() => setTask(null)}>Cerrar</button>
              <Submit busy="Restableciendo…">Restablecer contraseña</Submit>
            </div>
          </div>
        </AccountForm>
      </> : <>
        <h3 className="a-account-subtitle">
          {task.mode === 'revoke' ? 'Retirar el acceso de ' : 'Devolver el acceso a '}{task.account.username}</h3>
        <AccountForm action={setPanelAccess} label={(task.mode === 'revoke' ? 'Retirar el acceso de ' : 'Devolver el acceso a ') + task.account.username}>
          <input type="hidden" name="user_id" value={task.account.userId} />
          <input type="hidden" name="intent" value={task.mode} />
          <div className="a-account-footer">
            <p className="a-hint">{task.mode === 'revoke'
              ? 'No se borra la cuenta: deja de entrar al panel y de escribir en la base, y podés devolverle el acceso cuando quieras.'
              : 'Vuelve a entrar con el usuario y la contraseña que ya tenía.'}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="a-btn" onClick={() => setTask(null)}>Cancelar</button>
              <Submit busy={task.mode === 'revoke' ? 'Retirando…' : 'Devolviendo…'}>
                {task.mode === 'revoke' ? 'Retirar el acceso' : 'Devolver el acceso'}</Submit>
            </div>
          </div>
        </AccountForm>
      </>}
    </div>}

    <div className="a-account-body a-account-divider">
      <h3 className="a-account-subtitle">Crear usuario</h3>
      <AccountForm action={createPanelAccount} label="Crear administrador">
        <div className="a-grid a-account-create">
          <div><label className="a-label" htmlFor="account-username">Usuario</label><input id="account-username" name="username" className="a-field" autoComplete="off" autoCapitalize="none" spellCheck={false} pattern="[a-zA-Z0-9][a-zA-Z0-9._\-]{2,31}" minLength={3} maxLength={32} required /></div>
          <div><label className="a-label" htmlFor="account-name">Nombre completo</label><input id="account-name" name="full_name" className="a-field" autoComplete="off" maxLength={100} required /></div>
          <PasswordField id="account-password" name="password" label="Contraseña" />
          <div><label className="a-label" htmlFor="account-role">Rol</label><select id="account-role" className="a-field" disabled defaultValue="admin"><option value="admin">Administrador</option></select></div>
        </div>
        <div className="a-account-footer">
          <p className="a-hint">Solo el moderador crea usuarios, restablece contraseñas, retira accesos y borra cuentas. Las nuevas cuentas administran la tienda.</p>
          <Submit busy="Creando…"><span aria-hidden="true">＋</span> Crear usuario</Submit>
        </div>
      </AccountForm>
    </div>
  </section>
}
