import { useCallback, useEffect, useRef, useState, type FormEvent, type RefObject } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { PERMISSIONS, ROLE_LABEL, type Permission } from './access'
import {
  PERMISSION_HINT, PERMISSION_LABEL, STATUS_LABEL, afterInvite, grantedCount, initials, enabledArgs, inviteArgs, loadTeam, permissionArgs,
  runTeamAction, withEnabled, withPermission, type InviteForm, type TeamMember,
} from './team'

type Actions = {
  busy: boolean
  onToggle: (member: TeamMember, permission: Permission, granted: boolean) => void
  onEnable: (member: TeamMember, enabled: boolean) => void
}

const STATUS_TONE: Record<TeamMember['status'], string> = {
  active: 'ok', invited: 'neutral', disabled: 'alert',
}

// UC-01 / wireframe 03-00: people on the left, the chosen person's six permissions on the
// right. Each permission is still saved on its own, at once (03-02 has no batch save).
export function TeamList({ members, busy, selectedId, onSelect, onToggle, onEnable, headingRef }: {
  members: TeamMember[]
  selectedId?: string | null
  onSelect?: (id: string) => void
  headingRef?: RefObject<HTMLHeadingElement>
} & Actions) {
  const team = members.filter(member => member.role !== 'owner')
  const people = [...members.filter(member => member.role === 'owner'), ...team]
  const selected = people.find(member => member.id === selectedId) ?? team[0] ?? people[0]
  return <>
    {team.length === 0 && (
      <div className="empty-card">
        <h2>Você ainda não cadastrou ninguém</h2>
        <p>Cadastre a primeira pessoa da equipe abaixo. Ela só terá acesso ao que você permitir.</p>
      </div>
    )}
    {selected && <div className="team-layout">
      <div>
        <h2>Pessoas ({people.length})</h2>
        {/* role="list": Safari drops list semantics when list-style is none. */}
        <ul className="team-people" role="list">
          {people.map(member => (
            <li key={member.id}>
              <button type="button" aria-current={member.id === selected.id ? 'true' : undefined}
                onClick={() => onSelect?.(member.id)}>
                <span className="avatar" aria-hidden="true">{initials(member.name)}</span>
                <span><strong>{member.name}</strong><span className="muted">{member.email}</span></span>
                <span className="muted">{ROLE_LABEL[member.role]} · {STATUS_LABEL[member.status]} · {member.role !== 'owner' && !Object.values(member.permissions).some(Boolean) ? 'Sem permissões' : grantedCount(member)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <section className="team-detail" aria-labelledby="pessoa-titulo">
        <div className="team-detail-head">
          {/* Focus moves here when another person is chosen, so the change is announced. */}
          <h2 id="pessoa-titulo" tabIndex={-1} ref={headingRef}>{selected.name}</h2>
          <span className={`badge badge-${STATUS_TONE[selected.status]}`}>{STATUS_LABEL[selected.status]}</span>
        </div>
        <p className="muted">{selected.email} · {ROLE_LABEL[selected.role]}</p>
        {selected.role === 'owner'
          ? <p className="notice">O dono sempre tem todas as permissões, e elas não podem ser retiradas.</p>
          : <>
            <fieldset aria-busy={busy}>
              <legend>Permissões de {selected.name}</legend>
              {PERMISSIONS.map(permission => (
                <div key={permission} className="permission"
                  onClick={event => {
                    if (busy) return
                    const target = event.target as HTMLElement
                    if (target.closest('input, label')) return
                    onToggle(selected, permission, !selected.permissions[permission])
                  }}>
                  {/* aria-disabled keeps keyboard focus where it was; the click is ignored while saving. */}
                  <input type="checkbox" id={`perm-${permission}`} aria-describedby={`perm-${permission}-hint`}
                    checked={selected.permissions[permission]} aria-disabled={busy}
                    onChange={event => { if (!busy) onToggle(selected, permission, event.target.checked) }} />
                  <span>
                    <label htmlFor={`perm-${permission}`}><strong>{PERMISSION_LABEL[permission]}</strong></label>
                    <span className="muted" id={`perm-${permission}-hint`}>{PERMISSION_HINT[permission]}</span>
                  </span>
                </div>
              ))}
            </fieldset>
            <p className="notice">As permissões valem também no servidor: quem não tem a permissão não consegue fazer a ação por outro caminho. Cada mudança é salva na hora.</p>
            <button type="button"
              className={selected.status === 'disabled' ? 'primary' : 'button-danger-outline'}
              aria-disabled={busy}
              onClick={() => { if (!busy) onEnable(selected, selected.status === 'disabled') }}>
              {selected.status === 'disabled' ? `Reativar ${selected.name}` : `Desativar ${selected.name}`}
            </button>
          </>}
      </section>
    </div>}
  </>
}

export function TeamScreen({ client, commerceId }: { client: SupabaseClient; commerceId: string }) {
  const [members, setMembers] = useState<TeamMember[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [grants, setGrants] = useState<Permission[]>([])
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
      call: () => client.rpc('invite_with_permissions', {
        ...inviteArgs(commerceId, sent.name, sent.email, sent.role), p_permissions: grants,
      }),
      done: `Convite registrado. Peça a ${sent.name.trim()} para criar a conta com este e-mail.`,
      kind: 'invite',
      onSuccess: () => { setGrants([]); setForm(current => afterInvite(current, sent)) },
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

  const hasTeam = members.some(member => member.role !== 'owner')
  return <>
    {hasTeam && (
      <p className="page-action">
        <button type="button" className="button-outline" onClick={() => {
          nameRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
          nameRef.current?.focus({ preventScroll: true })
        }}>
          + Cadastrar pessoa
        </button>
      </p>
    )}
    <p role="status" aria-live="polite" className="status-banner">{message}</p>
    <TeamList members={members} busy={busy} selectedId={selectedId} headingRef={headingRef}
      onSelect={id => { setSelectedId(id); requestAnimationFrame(() => headingRef.current?.focus()) }}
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
    <form className="team-invite-form" onSubmit={invite} aria-labelledby="convidar-titulo">
      <div className="team-invite-head">
        <h2 id="convidar-titulo">Cadastrar pessoa</h2>
        <p className="muted">Só os acessos marcados serão concedidos. A pessoa entra no Mesa10 com o mesmo e-mail e aceita o convite.</p>
      </div>
      <fieldset disabled={busy} className="team-invite-fields"><legend>Dados do convite</legend>
        <label>Nome
          <input ref={nameRef} required maxLength={100} placeholder="Ex.: João Pereira" value={form.name}
            onChange={event => setForm({ ...form, name: event.target.value })} />
        </label>
        <label>E-mail
          <input type="email" required maxLength={320} placeholder="pessoa@comercio.com.br" value={form.email}
            onChange={event => setForm({ ...form, email: event.target.value })} />
        </label>
        <label>Papel
          <select value={form.role}
            onChange={event => { setGrants([]); setForm({ ...form, role: event.target.value as 'manager' | 'staff' }) }}>
            <option value="staff">Funcionário</option>
            <option value="manager">Gerente</option>
          </select>
        </label>
      </fieldset>
      <fieldset disabled={busy}>
        <legend>Permissões iniciais</legend>
        <button type="button" onClick={() => setGrants(form.role === 'manager'
          ? ['view_reviews', 'write_responses', 'edit_responses']
          : ['view_reviews', 'write_responses'])}>Usar sugestão para {ROLE_LABEL[form.role]}</button>
        {PERMISSIONS.map(permission => <label key={permission} className="grant-choice">
          <input type="checkbox" checked={grants.includes(permission)}
            onChange={e => setGrants(e.target.checked ? [...grants, permission] : grants.filter(p => p !== permission))} />
          {PERMISSION_LABEL[permission]}
        </label>)}
        {!grants.length && <strong>Sem permissões iniciais</strong>}
      </fieldset>
      {/* Same as the checkboxes: aria-disabled keeps focus; the lock ignores a second send. */}
      <button type="submit" aria-disabled={busy}>{busy ? 'Convidando…' : 'Convidar'}</button>
    </form>
  </>
}
