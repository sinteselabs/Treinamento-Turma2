import { useState } from 'react'

export function TechnicalId({ id }: { id: string }) {
  const [message, setMessage] = useState('')
  return <details>
    <summary>Informações técnicas</summary>
    <p className="mono-id">Identificador {id}</p>
    <button type="button" onClick={async () => {
      try {
        await navigator.clipboard.writeText(id)
        setMessage('Identificador copiado.')
      } catch {
        setMessage('Selecione o identificador acima para copiar manualmente.')
      }
    }}>Copiar identificador</button>
    <span role="status">{message}</span>
  </details>
}
