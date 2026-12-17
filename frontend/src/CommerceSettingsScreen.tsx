import { TechnicalId } from './TechnicalId'
import { useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { PERMISSIONS, ROLE_LABEL, type Access } from './access'
import { CHANNEL_LABEL, connectionState, type ChannelConnection } from './connections'
import { PERMISSION_LABEL } from './team'

const DATE = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' })

type CommerceRow = {
  id: string
  name: string
  status: 'active' | 'closure_requested' | 'closed'
  created_at: string
  updated_at: string
}

const COMMERCE_STATUS: Record<CommerceRow['status'], { label: string; tone: string }> = {
  active: { label: 'Ativo', tone: 'ok' },
  closure_requested: { label: 'Encerramento solicitado', tone: 'alert' },
  closed: { label: 'Encerrado', tone: 'alert' },
}

export function CommerceSettingsScreen({
  client,
  access,
  connections, onRenamed,
}: {
  onRenamed?: () => void
  client?: SupabaseClient
  access: Access
  connections: ChannelConnection[] | null
}) {
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [commerce, setCommerce] = useState<CommerceRow | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    if (!client) return
    let active = true
    setLoadError(false)
    Promise.resolve(
      client
        .from('commerces')
        .select('id, name, status, created_at, updated_at')
        .eq('id', access.commerceId)
        .maybeSingle(),
    )
      .then(({ data, error }) => {
        if (!active) return
        if (error || !data) setLoadError(true)
        else setCommerce((data as CommerceRow | null) ?? null)
      })
      .catch(() => {
        if (active) setLoadError(true)
      })
    return () => { active = false }
  }, [client, access.commerceId, refreshKey])

  const statusMeta = commerce && !loadError ? COMMERCE_STATUS[commerce.status] : null
  const grantedPermissions = PERMISSIONS.filter(permission => access.permissions[permission])

  return (
    <div className="settings-grid">
      <section className="settings-card" aria-labelledby="empresa-dados-titulo">
        <div className="card-head">
          <h2 id="empresa-dados-titulo">Cadastro do estabelecimento</h2>
          {statusMeta && <span className={`badge badge-${statusMeta.tone}`}>{statusMeta.label}</span>}
        </div>

        {loadError && (
          <div className="alert">
            <p>Não foi possível ler os detalhes completos do comércio.</p>
            <button type="button" className="button-outline" onClick={() => setRefreshKey(k => k + 1)}>
              Tentar novamente
            </button>
          </div>
        )}

        <dl className="settings-dl">
          <dt>Nome do comércio</dt>
          <dd>{commerce?.name ?? access.commerceName}</dd>

          <dt>Seu vínculo</dt>
          <dd>{ROLE_LABEL[access.role]}</dd>
          {commerce?.created_at && <>
            <dt>Cadastrado em</dt>
            <dd>{DATE.format(new Date(commerce.created_at))}</dd>
          </>}
          {commerce?.updated_at && <>
            <dt>Última atualização</dt>
            <dd>{DATE.format(new Date(commerce.updated_at))}</dd>
          </>}
        </dl>
        {client && access.role === 'owner' && commerce?.status === 'active' && !loadError &&
          <form onSubmit={async event => {
            event.preventDefault()
            const name = String(new FormData(event.currentTarget).get('name')).trim()
            if (!name || saving) return
            setSaving(true)
            try {
              const { error } = await client.rpc('rename_commerce', { p_commerce_id: access.commerceId, p_name: name })
              if (error) throw error
              setFeedback('Nome atualizado.')
              setRefreshKey(k => k + 1)
              onRenamed?.()
            } catch {
              setFeedback('Não foi possível alterar o nome. Tente novamente.')
            } finally {
              setSaving(false)
            }
          }}>
            <label>Editar nome<input name="name" required pattern=".*\S.*" maxLength={120} defaultValue={commerce.name} /></label>
            <button disabled={saving}>Salvar nome</button>
            <span role="status">{feedback}</span>
          </form>}
        <TechnicalId id={access.commerceId} />
      </section>

      <section className="settings-card" aria-labelledby="empresa-operacao-titulo">
        <h2 id="empresa-operacao-titulo">
          {access.role === 'owner' ? 'Canais e operação' : 'Suas permissões neste comércio'}
        </h2>
        {access.role === 'owner' ? (
          <>
            {connections && connections.length > 0 ? (
              <ul className="settings-list" role="list">
                {connections.map(connection => (
                  <li key={connection.channel}>
                    <span>{CHANNEL_LABEL[connection.channel]}</span>
                    <span className={`badge ${connection.status === 'connected' ? 'badge-ok' : 'badge-neutral'}`}>
                      {connectionState(connection)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">Consulte o estado do Google e do Facebook na tela de Conexões.</p>
            )}
            <div className="inline-actions">
              <a href="#/conexoes" className="action-link">Gerenciar conexões</a>
              <a href="#/automacao" className="action-link">Respostas automáticas</a>
              <a href="#/equipe" className="action-link">Equipe</a>
            </div>
          </>
        ) : (
          <>
            <p className="muted">O dono do comércio controla individualmente o que você pode acessar:</p>
            {grantedPermissions.length === 0 ? (
              <p className="notice">Nenhuma permissão concedida até o momento.</p>
            ) : (
              <ul className="settings-list" role="list">
                {grantedPermissions.map(permission => (
                  <li key={permission}>
                    <span>{PERMISSION_LABEL[permission]}</span>
                    <span className="badge badge-ok">Liberada</span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      <section className="settings-card settings-card-wide" aria-labelledby="empresa-privacidade-titulo">
        <h2 id="empresa-privacidade-titulo">Dados pessoais, IA e retenção</h2>
        <div className="privacy-points">
          <details><summary>Redução de dados para IA</summary>o nome e o identificador do cliente não são enviados ao modelo; o texto e a nota passam por mascaramento de dados detectáveis antes da geração de sugestões.
          </details>
          <details><summary>Retenção prevista (~3 anos)</summary>avaliações, respostas e identificadores de autor são mantidos para consulta de histórico e reconhecimento de autores recorrentes.
          </details>
          <details><summary>Publicações em canais externos</summary>respostas já publicadas no Google ou no Facebook não são apagadas automaticamente por uma exclusão local no Mesa10.
          </details>
        </div>
      </section>
    </div>
  )
}
