import type { SupabaseClient } from '@supabase/supabase-js'

// 03-03 · FR-03 / FR-04: what the signed-in person may see. The server (RLS and
// the 03-02 functions) still enforces every action; this only hides what is not granted.
export const PERMISSIONS = [
  'view_reviews', 'write_responses', 'publish_responses',
  'edit_responses', 'delete_responses', 'configure_automation',
] as const
export type Permission = typeof PERMISSIONS[number]
export type Role = 'owner' | 'manager' | 'staff'

export type Access = {
  commerceId: string
  commerceName: string
  memberId: string
  role: Role
  permissions: Record<Permission, boolean>
}

export type Screen = 'avaliacoes' | 'conexoes' | 'automacao' | 'equipe'

export const SCREENS: { id: Screen; label: string }[] = [
  { id: 'avaliacoes', label: 'Avaliações e respostas' },
  { id: 'conexoes', label: 'Conexões' },
  { id: 'automacao', label: 'Respostas automáticas' },
  { id: 'equipe', label: 'Equipe' },
]

type MemberRow = {
  id: string
  commerce_id: string
  role: Role
  commerces: { name: string } | null
  member_permissions?: Partial<Record<`can_${Permission}`, boolean>> | null
}

// The owner always holds the six permissions (private.can_access in 01-08).
export function buildAccess(row: MemberRow): Access {
  const flags = row.member_permissions ?? {}
  const permissions = Object.fromEntries(PERMISSIONS.map(permission => [
    permission, row.role === 'owner' || flags[`can_${permission}`] === true,
  ])) as Record<Permission, boolean>
  return {
    commerceId: row.commerce_id,
    commerceName: row.commerces?.name ?? 'Comércio',
    memberId: row.id,
    role: row.role,
    permissions,
  }
}

// FR-04: team and connections are owner-only (03-02 and the channel contract).
export function allowedScreens(access: Access): Screen[] {
  return SCREENS.map(screen => screen.id).filter(screen => {
    if (screen === 'equipe' || screen === 'conexoes') return access.role === 'owner'
    if (screen === 'automacao') return access.permissions.configure_automation
    return access.permissions.view_reviews
  })
}

// A screen typed in the address bar that is not allowed falls back to the first allowed.
export function resolveScreen(hash: string, access: Access): Screen | null {
  const allowed = allowedScreens(access)
  const requested = hash.replace(/^#\/?/, '') as Screen
  return allowed.includes(requested) ? requested : (allowed[0] ?? null)
}

// Rows are read under RLS: an active member reads only its own rows (03-02).
// Two plain queries: member_permissions has two foreign keys to members.
export async function loadAccess(client: SupabaseClient, userId: string): Promise<Access[]> {
  const members = await client.from('members')
    .select('id, commerce_id, role, commerces(name)')
    .eq('auth_user_id', userId).eq('status', 'active')
    .order('created_at').order('id')
  if (members.error) throw members.error
  const rows = (members.data ?? []) as unknown as MemberRow[]
  if (rows.length === 0) return []
  const grants = await client.from('member_permissions')
    .select('member_id, ' + PERMISSIONS.map(permission => `can_${permission}`).join(', '))
    .in('member_id', rows.map(row => row.id))
  if (grants.error) throw grants.error
  const byMember = new Map((grants.data ?? []).map(grant => {
    const row = grant as unknown as { member_id: string }
    return [row.member_id, grant as unknown as MemberRow['member_permissions']]
  }))
  return rows.map(row => buildAccess({ ...row, member_permissions: byMember.get(row.id) }))
}

export type Invitation = {
  invitation_id: string
  commerce_name: string
  member_role: Role
}

export function invitationErrorMessage(error: { code?: string } | null): string {
  if (!error) return ''
  if (error.code === '22023') return 'Confirme seu e-mail para responder aos convites.'
  if (error.code === '23505') return 'Você já faz parte deste comércio.'
  if (error.code === '42501') return 'Este convite não está mais disponível.'
  if (error.code === '28000') return 'Sua sessão expirou. Entre novamente.'
  return 'Não foi possível responder ao convite. Tente novamente.'
}

export const ROLE_LABEL: Record<Role, string> = {
  owner: 'Dono', manager: 'Gerente', staff: 'Funcionário',
}

// Keeps the commerce on screen across reloads; picks the first only when it is gone.
export function keepSelection(previous: string | null, accesses: Access[]): string | null {
  if (previous && accesses.some(access => access.memberId === previous)) return previous
  return accesses[0]?.memberId ?? null
}

// An invitation already answered leaves the list at once, before the reload arrives.
export function withoutAnswered(invitations: Invitation[], answered: ReadonlySet<string>): Invitation[] {
  return invitations.filter(invitation => !answered.has(invitation.invitation_id))
}

// A reload without the answered invitation confirms it left; release its ID so a
// later reactivation with the same ID shows up again. IDs still listed stay locked.
export function stillAnswered(answered: ReadonlySet<string>, invitations: Invitation[]): Set<string> {
  const listed = new Set(invitations.map(invitation => invitation.invitation_id))
  return new Set([...answered].filter(id => listed.has(id)))
}

// Answered, or no longer available (42501, 23505): it cannot be answered again.
// Network and session errors keep the invitation for another try.
export function isFinalAnswer(error: { code?: string } | null): boolean {
  return !error || error.code === '42501' || error.code === '23505'
}
