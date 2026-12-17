import type { SupabaseClient } from '@supabase/supabase-js'
import { PERMISSIONS, type Permission, type Role } from './access'

// 03-03 · FR-03 / FR-12 / UC-01: the owner manages the team through the 03-02 functions.
export type MemberStatus = 'invited' | 'active' | 'disabled'

export type TeamMember = {
  id: string
  name: string
  email: string
  role: Role
  status: MemberStatus
  permissions: Record<Permission, boolean>
}

export const PERMISSION_LABEL: Record<Permission, string> = {
  view_reviews: 'Ver avaliações',
  write_responses: 'Escrever respostas',
  publish_responses: 'Publicar respostas',
  edit_responses: 'Editar respostas',
  delete_responses: 'Apagar respostas',
  configure_automation: 'Configurar respostas automáticas',
}

// Descriptions from the Equipe wireframe (03-00), shown under each permission.
export const PERMISSION_HINT: Record<Permission, string> = {
  view_reviews: 'Consultar as avaliações e as respostas.',
  write_responses: 'Pedir sugestão à IA e escrever ou ajustar o texto.',
  publish_responses: 'Enviar a resposta ao canal, sem aprovação do dono.',
  edit_responses: 'Alterar respostas já publicadas, quando o canal permitir.',
  delete_responses: 'Remover respostas publicadas, quando o canal permitir.',
  configure_automation: 'Alterar o critério, o tom e o liga/desliga das respostas automáticas.',
}

export const grantedCount = (member: TeamMember) =>
  member.role === 'owner' ? 'Todas' : `${PERMISSIONS.filter(p => member.permissions[p]).length} de 6`

export const initials = (name: string) =>
  (name.match(/\p{L}+/gu) ?? []).slice(0, 2).map(word => word[0]).join('').toUpperCase()

export const STATUS_LABEL: Record<MemberStatus, string> = {
  invited: 'Convite pendente', active: 'Ativo', disabled: 'Desativado',
}

type Grants = Partial<Record<`can_${Permission}`, boolean>> & { member_id: string }

// Only the owner reads the whole team under RLS (03-02); others get their own row only.
export async function loadTeam(client: SupabaseClient, commerceId: string): Promise<TeamMember[]> {
  const members = await client.from('members')
    .select('id, name, email, role, status')
    .eq('commerce_id', commerceId)
    .order('created_at').order('id')
  if (members.error) throw members.error
  const grants = await client.from('member_permissions')
    .select('member_id, ' + PERMISSIONS.map(permission => `can_${permission}`).join(', '))
    .eq('commerce_id', commerceId)
  if (grants.error) throw grants.error
  const byMember = new Map(((grants.data ?? []) as unknown as Grants[])
    .map(grant => [grant.member_id, grant]))
  return ((members.data ?? []) as Omit<TeamMember, 'permissions'>[]).map(member => {
    const grant = byMember.get(member.id)
    return {
      ...member,
      permissions: Object.fromEntries(PERMISSIONS.map(permission => [
        permission, member.role === 'owner' || grant?.[`can_${permission}`] === true,
      ])) as Record<Permission, boolean>,
    }
  })
}

// 22023 means bad invite data on invite_member, but a blocked change (the
// owner's access, an unknown permission or status) on the other 03-02 functions.
export function teamErrorMessage(error: { code?: string } | null, action: 'invite' | 'change' = 'change'): string {
  if (!error) return ''
  if (error.code === '23505') return 'Já existe alguém com este e-mail na equipe.'
  if (error.code === '22023') return action === 'invite'
    ? 'Confira o nome, o e-mail e o papel informados.'
    : 'Esta alteração não é permitida para esta pessoa.'
  if (error.code === '42501') return 'Somente o dono do comércio pode alterar a equipe.'
  if (error.code === '28000') return 'Sua sessão expirou. Entre novamente.'
  return 'Não foi possível salvar a alteração. Tente novamente.'
}

// Parameters of the 03-02 functions, kept apart so they are tested against the contract.
export const inviteArgs = (commerceId: string, name: string, email: string, role: 'manager' | 'staff') =>
  ({ p_commerce_id: commerceId, p_name: name.trim(), p_email: email.trim(), p_role: role })
export const permissionArgs = (memberId: string, permission: Permission, granted: boolean) =>
  ({ p_member_id: memberId, p_permission: permission, p_granted: granted })
export const enabledArgs = (memberId: string, enabled: boolean) =>
  ({ p_member_id: memberId, p_enabled: enabled })

// Confirmed changes, applied to the list before the reload arrives (review of PR #68).
export const withPermission = (members: TeamMember[], id: string, permission: Permission, granted: boolean) =>
  members.map(member => member.id === id
    ? { ...member, permissions: { ...member.permissions, [permission]: granted } } : member)
export const withEnabled = (members: TeamMember[], id: string, enabled: boolean) =>
  members.map(member => member.id === id
    ? { ...member, status: enabled ? 'active' as const : 'disabled' as const } : member)

export type InviteForm = { name: string; email: string; role: 'manager' | 'staff' }

// A new invite typed while the previous one was being sent is kept.
export const afterInvite = (current: InviteForm, sent: InviteForm): InviteForm =>
  current.name === sent.name && current.email === sent.email && current.role === sent.role
    ? { ...current, name: '', email: '' } : current

type Result = { error: { code?: string } | null }
export type TeamIO<T = TeamMember> = {
  setBusy: (busy: boolean) => void
  setMessage: (message: string) => void
  update: (change: (items: T[]) => T[]) => void
  reload: () => Promise<T[]>
  setMembers: (items: T[]) => void
  // Called when the list could not be read back; saved says whether the call itself
  // was confirmed, so the screen never claims a write that failed (review of PR #79).
  onReloadFailed?: (saved: boolean) => void
}

// One action at a time: the lock holds through the call AND the reload, so no
// click lands on a list that does not show the confirmed state yet.
// Also used by the Connections screen (03-03, delivery 3) with its own messages.
export async function runTeamAction<T = TeamMember>(lock: { current: boolean }, io: TeamIO<T>, action: {
  call: () => PromiseLike<Result>
  apply?: (items: T[]) => T[]
  errorMessage?: (error: { code?: string }) => string
  done: string
  kind?: 'invite' | 'change'
  // Runs only after the server confirmed, e.g. to clear the invite form.
  onSuccess?: () => void
}): Promise<boolean> {
  if (lock.current) return false
  lock.current = true
  io.setBusy(true)
  io.setMessage('Salvando…')
  try {
    let ok = false
    try {
      const { error } = await action.call()
      ok = !error
      if (error) io.setMessage((action.errorMessage ?? (e => teamErrorMessage(e, action.kind)))(error))
      else {
        if (action.apply) io.update(action.apply)
        action.onSuccess?.()
        io.setMessage(action.done)
      }
    } catch {
      io.setMessage((action.errorMessage ?? teamErrorMessage)({}))
    }
    // Read again even after an error: the server is the source of truth.
    try { io.setMembers(await io.reload()) } catch { io.onReloadFailed?.(ok) }
    return ok
  } finally {
    lock.current = false
    io.setBusy(false)
  }
}
