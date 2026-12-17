import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { PERMISSIONS, ROLE_LABEL, type Permission } from './access'
import {
  PERMISSION_LABEL, STATUS_LABEL, afterInvite, enabledArgs, inviteArgs, loadTeam, permissionArgs,
  runTeamAction, withEnabled, withPermission, type InviteForm, type TeamMember,
} from './team'

type Actions = {
  busy: boolean
  onToggle: (member: TeamMember, permission: Permission, granted: boolean) => void
  onEnable: (member: TeamMember, enabled: boolean) => void
}

// UC-01: each permission is granted or revoked on its own and saved at once.
export function TeamList({ members, busy, onToggle, onEnable }: { members: TeamMember[] } & Actions) {
  const team = members.filter(member => member.role !== 'owner')
  return <>
    {team.length === 0 && <p>Nenhuma pessoa na equipe ainda. Convide a primeira abaixo.</p>}
    <ul className="team-list">
      {team.map(member => (
        <li key={member.id}>
          <p><strong>{member.name}</strong> · {member.email} · {ROLE_LABEL[member.role]}
            {' · '}{STATUS_LABEL[member.status]}</p>
          <fieldset aria-busy={busy}>
            <legend>Permissões de {member.name}</legend>
            {PERMISSIONS.map(permission => (
              <label key={permission}>
                {/* aria-disabled keeps keyboard focus where it was; the click is ignored while saving. */}
                <input type="checkbox" checked={member.permissions[permission]} aria-disabled={busy}
                  onChange={event => { if (!busy) onToggle(member, permission, event.target.checked) }} />
                {PERMISSION_LABEL[permission]}
              </label>
            ))}
          </fieldset>
          <button type="button" aria-disabled={busy}
            onClick={() => { if (!busy) onEnable(member, member.status === 'disabled') }}>
            {member.status === 'disabled' ? `Reativar ${member.name}` : `Desativar ${member.name}`}
          </button>
        </li>
      ))}
    </ul>
  </>
}

export function TeamScreen({ client, commerceId }: { client: SupabaseClient; commerceId: string }) {
  const [members, setMembers] = useState<TeamMember[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [form, setForm] = useState<InviteForm>({ name: '', email: '', role: 'staff' })
  const [refreshKey, setRefreshKey] = useState(0)
  const refresh = useCallback(() => setRefreshKey(key => key + 1), [])
  // Blocks a second call before React re-renders; held until the reload is shown.
  const pending = useRef(false)

  useEffect(() => {
    let active = true
    setLoadError(false)
    loadTeam(client, commerceId)
      .then(team => { if (active) setMembers(team) })
      .catch(() => { if (active) setLoadError(true) })
    return () => { active = false }
  }, [client, commerceId, refreshKey])

  const io = {
    setBusy, setMessage, setMembers,
    update: (change: (list: TeamMember[]) => TeamMember[]) => setMembers(list => list && change(list)),
    reload: () => loadTeam(client, commerceId),
  }

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const sent = form
    if (!sent.name.trim() || !sent.email.trim()) {
      setMessage('Preencha o nome e o e-mail.')
      return
    }
    await runTeamAction(pending, io, {
      call: () => client.rpc('invite_member', inviteArgs(commerceId, sent.name, sent.email, sent.role)),
      done: `Convite registrado. Peça a ${sent.name.trim()} para criar a conta com este e-mail.`,
      kind: 'invite',
      onSuccess: () => setForm(current => afterInvite(current, sent)),
    })
  }

  if (loadError) {
    return <>
      <p>Não foi possível carregar a equipe.</p>
      <button type="button" onClick={refresh}>Tentar novamente</button>
      <p role="status" aria-live="polite">{message}</p>
    </>
  }
  if (members === null) return <p>Carregando equipe…</p>

  return <>
    <TeamList members={members} busy={busy}
      onToggle={(member, permission, granted) => void runTeamAction(pending, io, {
        call: () => client.rpc('set_member_permission', permissionArgs(member.id, permission, granted)),
        apply: list => withPermission(list, member.id, permission, granted),
        done: `${PERMISSION_LABEL[permission]}: ${granted ? 'concedida' : 'retirada'} para ${member.name}.`,
      })}
      onEnable={(member, enabled) => void runTeamAction(pending, io, {
        call: () => client.rpc('set_member_enabled', enabledArgs(member.id, enabled)),
        apply: list => withEnabled(list, member.id, enabled),
        done: `${member.name} ${enabled ? 'reativado' : 'desativado'}.`,
      })} />
    <form onSubmit={invite} aria-labelledby="convidar-titulo">
      <h4 id="convidar-titulo">Convidar pessoa</h4>
      <label>Nome
        <input required maxLength={100} value={form.name}
          onChange={event => setForm({ ...form, name: event.target.value })} />
      </label>
      <label>E-mail
        <input type="email" required maxLength={320} value={form.email}
          onChange={event => setForm({ ...form, email: event.target.value })} />
      </label>
      <label>Papel
        <select value={form.role}
          onChange={event => setForm({ ...form, role: event.target.value as 'manager' | 'staff' })}>
          <option value="staff">Funcionário</option>
          <option value="manager">Gerente</option>
        </select>
      </label>
      {/* Same as the checkboxes: aria-disabled keeps focus; the lock ignores a second send. */}
      <button type="submit" aria-disabled={busy}>Convidar</button>
      <p>O convite começa sem nenhuma permissão. A pessoa entra no Mesa10 com o mesmo e-mail e aceita o convite.</p>
    </form>
    <p role="status" aria-live="polite">{message}</p>
  </>
}
