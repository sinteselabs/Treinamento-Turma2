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
  configure_automation: 'Configurar automação',
}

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
