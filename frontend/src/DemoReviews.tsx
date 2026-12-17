import { useState } from 'react'
import './reviews.css'

// D-008: public, fictional demo content. It is never written to a commerce or sent to a channel.
const DEMO_REVIEWS = [
  { id: 'demo-google-1', channel: 'Google', author: 'Cliente da demonstração', rating: '5 estrelas', text: 'Atendimento rápido e pedido caprichado. Voltaria com certeza.' },
  { id: 'demo-facebook-1', channel: 'Facebook', author: 'Visitante da demonstração', rating: 'Recomenda', text: 'Equipe atenciosa e ambiente agradável. Recomendo!' },
  { id: 'demo-google-2', channel: 'Google', author: 'Outra cliente da demonstração', rating: '3 estrelas', text: 'Gostei do produto, mas esperei mais do que imaginava.' },
] as const

export function DemoReviews() {
  const [selected, setSelected] = useState<string>(DEMO_REVIEWS[0].id)
  const review = DEMO_REVIEWS.find(item => item.id === selected) ?? DEMO_REVIEWS[0]
  return <section aria-label="Avaliações de demonstração">
    <p className="notice">Avaliações fictícias para demonstrar o Mesa10. Elas não pertencem ao seu comércio e não recebem respostas nem publicação.</p>
    <div className="reviews-grid">
      <ul className="reviews-list" aria-label="Lista de avaliações de demonstração">
        {DEMO_REVIEWS.map(item => <li key={item.id}>
          <button type="button" className="review-card" aria-pressed={item.id === review.id} onClick={() => setSelected(item.id)}>
            <span className="card-head"><strong>{item.author}</strong><span className="badge">Modo simulado</span></span>
            <span className="review-meta">{item.channel} · {item.rating}</span>
            <span>{item.text}</span>
          </button>
        </li>)}
      </ul>
      <article className="review-detail" aria-label="Detalhe da avaliação de demonstração">
        <div className="card-head"><h2>{review.author}</h2><span className="badge">Modo simulado</span></div>
        <p className="review-meta">{review.channel} · {review.rating}</p>
        <p>{review.text}</p>
      </article>
    </div>
  </section>
}
