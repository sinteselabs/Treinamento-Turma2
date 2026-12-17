import { ROLE_LABEL, type Invitation } from './access'

// 03-03 · UC-01: each pending invitation is accepted or declined on its own (03-02).
export function InvitationList({ invitations, busy, onAccept, onDecline }: {
  invitations: Invitation[]
  busy: boolean
  onAccept: (invitationId: string) => void
  onDecline: (invitationId: string) => void
}) {
  return (
    <section aria-labelledby="convites-titulo">
      <h2 id="convites-titulo">Convites pendentes</h2>
      <p>Você foi convidado para a equipe destes comércios. Aceite para começar a usar o Mesa10 com eles.</p>
      <ul className="invitation-list">
        {invitations.map(invitation => (
          <li key={invitation.invitation_id}>
            <span>
              <strong>{invitation.commerce_name}</strong> · {ROLE_LABEL[invitation.member_role]}
            </span>
            <span className="actions">
              <button type="button" className="primary" disabled={busy}
                aria-label={`Aceitar convite de ${invitation.commerce_name}`}
                onClick={() => onAccept(invitation.invitation_id)}>Aceitar</button>
              <button type="button" className="button-outline" disabled={busy}
                aria-label={`Recusar convite de ${invitation.commerce_name}`}
                onClick={() => onDecline(invitation.invitation_id)}>Recusar</button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
