import { AuthPanel } from './AuthPanel'
import { supabase } from './supabase'
import { BrandLogo, ThemeToggle } from './ThemeToggle'

export function App() {
  return (
    <>
      <header className="site-header">
        <a href="#content">Pular para o conteúdo</a>
        <div className="site-header-bar">
          <h1 className="site-brand">
            <a href="/"><BrandLogo /></a>
          </h1>
          <ThemeToggle />
        </div>
      </header>
      <main id="content" tabIndex={-1}>
        <div className="auth-landing">
          <section className="landing-intro" aria-label="Sobre o Mesa10">
            <p className="eyebrow">Reputação de comércios</p>
            <p className="landing-headline">Acompanhe as avaliações do seu comércio no Google e no Facebook.</p>
            <p className="landing-sub">
              Reúna novas avaliações em um único lugar, responda com apoio de IA no tom do seu negócio e defina exatamente o que cada pessoa da equipe pode fazer.
            </p>
            <ul className="landing-pillars">
              <li>
                <strong>Google e Facebook centralizados</strong>
                <span>Receba avaliações novas após a conexão dos canais, sem depender de conferência manual mensal.</span>
              </li>
              <li>
                <strong>Respostas com IA e travas</strong>
                <span>Escolha quais notas e recomendações recebem resposta automática e em que tom, com validações antes do envio.</span>
              </li>
              <li>
                <strong>Equipe com acesso granular</strong>
                <span>Convide gerentes e funcionários e libere separadamente ver, escrever, publicar, editar ou apagar respostas.</span>
              </li>
            </ul>
          </section>
          <div className="auth-card">
            {supabase ? <AuthPanel client={supabase} /> : (
              <p className="notice">As conexões com os canais e as respostas assistidas por IA estarão disponíveis após configurar o ambiente.</p>
            )}
          </div>
        </div>
      </main>
    </>
  )
}
