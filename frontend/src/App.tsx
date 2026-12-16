import { AuthPanel } from './AuthPanel'
import { supabase } from './supabase'

export function App() {
  return (
    <>
      <header className="site-header">
        <a href="#content">Pular para o conteúdo</a>
        <h1 className="site-brand">
          <a href="/">
            <img src="/brand/mesa10-logo-dark.svg" alt="Mesa10" width={960} height={224} />
          </a>
        </h1>
      </header>
      <main id="content" tabIndex={-1}>
        <p>Acompanhe as avaliações do seu comércio no Google e no Facebook.</p>
        {supabase ? <AuthPanel client={supabase} /> : (
          <p>As conexões com os canais e as respostas assistidas por IA estarão disponíveis em uma próxima etapa.</p>
        )}
      </main>
    </>
  )
}
