const { SiteHeader, SiteFooter, HeroShell, ParticleField, SectionHeader, PillarCard, TopicCard, AnimatedIcon, CompareToggle, AnimatedNumber } = window.SNteseLabsDesignSystem_b9293d;

const NAV = [
  { label: "Pilares", href: "#pilares" }, { label: "Governança de IA", href: "#governanca" },
  { label: "Olho na Lei", href: "#olho-na-lei" }, { label: "Sócios", href: "#socios" }, { label: "Comunidade", href: "comunidade.html" },
];

const PILARES = [
  { title: "Solução sob medida", callout: "Por que “tamanho único” não funciona mais?", support: "Atualmente, o orçamento vai para ferramentas e licenças com diversas funcionalidades desnecessárias, camuflando a que mais importa para o negócio.", closing: "Existe um jeito melhor: um sistema sob medida, com o que realmente importa.", items: ["Apenas funcionalidades necessárias", "Sem processo repetitivo manual", "Total controle sobre o fluxo de dados", "Padronização de processos e decisões", "Software com a identidade da empresa", "Observabilidade humana em cada etapa"], cta: { label: "Entrar em contato", href: "#contato" }, featured: true },
  { title: "Consultoria de Produção", callout: "Montamos o ambiente de produção e a disciplina para a equipe operar o método no dia a dia.", support: "Não existe mais “Engenharia de Prompt”: o mundo novo é a “Engenharia de Contexto”.", cta: { label: "Agendar uma reunião", href: "#contato" } },
  { title: "Venture Studio", callout: "Engenharia e rigor metodológico nos nossos produtos.", support: "Transformamos ideias em produtos completos e escaláveis.", cta: { label: "Faça parte do time", href: "comunidade.html" } },
];

const PRIVACIDADE = [
  { icon: "pin", title: "Dado hospedado no Brasil", description: "A hospedagem é contratada em região brasileira. A operação permanece sob jurisdição nacional." },
  { icon: "contract", title: "LGPD desde o desenho", description: "Base legal, finalidade e prazo de retenção definidos na descoberta, junto com a arquitetura." },
  { icon: "approval", title: "Revisão humana obrigatória", description: "Nenhuma saída de modelo vira ação sozinha. A IA propõe; uma pessoa aprova." },
  { icon: "eye", title: "Trilha auditável", description: "Cada decisão relevante é gravada com autor, data, versão em uso e justificativa." },
];
const IMPACTO = [
  { icon: "clock", title: "Ciclo curto, com direção", description: "Entregas frequentes e revisadas. O que muda de forma no caminho é corrigido no caminho." },
  { icon: "loop", title: "Decisão que sobrevive à equipe", description: "O registro responde ao porquê meses depois, mesmo se quem decidiu não estiver mais por perto." },
  { icon: "wallet", title: "Software do tamanho do problema", description: "Construído para o processo que existe. Sem engrenagens desnecessárias." },
  { icon: "question", title: "Documentação que sustenta a qualidade", description: "Contexto, escolha e consequência registrados a todo momento." },
];
const PARES = [
  { negative: { title: "Assinatura de SaaS genérico", support: "Paga-se por mil funcionalidades para usar vinte." }, positive: { title: "Descoberta", support: "Escopo e critérios de aceite acordados antes da primeira linha." } },
  { negative: { title: "Orçamento de squad tradicional", support: "O software sob medida existe, mas o custo do time inviabiliza começar." }, positive: { title: "Arquitetura", support: "Cada decisão estrutural é registrada em ADR, com alternativas e motivo." } },
  { negative: { title: "Vibe coding sem método", support: "Entrega rápida hoje custa irrastreabilidade amanhã." }, positive: { title: "Entrega", support: "Código, documentação e benchmark saem juntos." } },
  { negative: { title: "Decisão que ninguém assina", support: "A IA propõe e o resultado entra em produção sem responsável." }, positive: { title: "Revisão humana", support: "Um revisor qualificado aprova antes de seguir, em cada etapa." } },
  { negative: { title: "Dado fora do país", support: "A operação sai da jurisdição nacional e a conformidade fica difícil de comprovar." }, positive: { title: "Trilha auditável", support: "Hospedagem rastreável; histórico de decisões gravado e auditável." } },
];
const PROVA = [
  { rotulo: "No ar desde", texto: "07/2026", apoio: "Em produção, construído com o mesmo método do começo ao fim." },
  { rotulo: "Volume monitorado", numero: 78756, sufixo: "proposições", apoio: "Destas, 7.755 viraram lei. O corpus inteiro está vetorizado." },
  { rotulo: "Clientes ativos", numero: 0, apoio: "Produto em fase de validação." },
  { rotulo: "Leitura manual evitada", numero: 81297, sufixo: "documentos", apoio: "Proposições e notícias lidas, classificadas e vetorizadas pelo pipeline." },
];

function TopicGrid({ eyebrow, title, description, items }) {
  return (
    <section style={{ width: "100%", padding: "56px 24px" }}>
      <div style={{ margin: "0 auto", maxWidth: 1152 }}>
        <SectionHeader eyebrow={eyebrow} title={title} description={description} />
        <div style={{ marginTop: 56, display: "grid", gap: 24, gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
          {items.map((it) => <TopicCard key={it.title} icon={(p) => <AnimatedIcon kind={it.icon} {...p} />} title={it.title} description={it.description} />)}
        </div>
      </div>
    </section>
  );
}

function App() {
  return (
    <>
      <SiteHeader brandName="Síntese Labs" navItems={NAV} ctaLabel="Falar com a Síntese" ctaHref="#contato" logoDark="../../assets/logos/marca-dark-96.png" logoLight="../../assets/logos/marca-light-96.png" />
      <main>
        <HeroShell eyebrow="Venture Studio de IA aplicada" title={["Velocidade de IA.", "Rigor de engenharia."]}
          subtitle="Venture Studio e software sob medida, construídos com método e governança. Engenharia acima de tudo: cada etapa é observável e rastreável."
          ctas={[{ label: "Quero uma solução sob medida", href: "#contato", variant: "primario" }, { label: "Aprenda o método de síntese", href: "#contato", variant: "secundario" }, { label: "Entrar na comunidade", href: "comunidade.html", variant: "terciario" }]}
          background={<ParticleField />} />

        <section id="pilares" style={{ scrollMarginTop: 128, width: "100%", padding: "56px 24px" }}>
          <div style={{ margin: "0 auto", maxWidth: 1152 }}>
            <SectionHeader eyebrow="O método" title="Um método próprio de engenharia, em três frentes" description="A disciplina é a mesma nas três: escopo acordado antes, decisão registrada durante, revisão humana em cada etapa." />
            <div style={{ marginTop: 56, display: "grid", gap: 28, gridTemplateColumns: "repeat(3, 1fr)", gridTemplateRows: "repeat(2, 1fr)" }}>
              {PILARES.map((p, i) => <div key={p.title} style={i === 0 ? { gridColumn: "span 2", gridRow: "span 2" } : undefined}><PillarCard {...p} /></div>)}
            </div>
          </div>
        </section>

        {window.Governanca ? React.createElement(window.Governanca) : null}
        <TopicGrid eyebrow="Conformidade" title="Privacidade e conformidade por padrão" description="Conformidade não é uma etapa no fim do projeto: são decisões de arquitetura tomadas na primeira semana." items={PRIVACIDADE} />

        <section id="opcoes-riscos" style={{ scrollMarginTop: 128, width: "100%", padding: "56px 24px" }}>
          <div style={{ margin: "0 auto", maxWidth: 1152 }}>
            <SectionHeader eyebrow="Status quo x Síntese" title="O custo de manter as coisas como estão" description="De um lado, o que o mercado oferece hoje. Do outro, as cinco etapas do método da Síntese." />
            <div style={{ marginTop: 56, display: "flex", flexDirection: "column", gap: 20 }}>
              {PARES.map((par) => <CompareToggle key={par.positive.title} {...par} />)}
            </div>
          </div>
        </section>

        <TopicGrid eyebrow="Impacto potencial" title="O que muda quando o método entra desde o começo" description="Os ganhos aparecem no prazo, no orçamento e na capacidade de responder pelo que foi construído." items={IMPACTO} />

        <section id="olho-na-lei" style={{ scrollMarginTop: 128, width: "100%", padding: "56px 24px" }}>
          <div style={{ margin: "0 auto", maxWidth: 1152 }}>
            <SectionHeader eyebrow="Prova" title="Olho na Lei" description="O primeiro produto, construído e validado com o método de desenvolvimento da Síntese." />
            <div className="sl-card-flutuante" style={{ marginTop: 56, padding: 44, display: "grid", gap: 40, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
              {PROVA.map((item) => (
                <div key={item.rotulo}>
                  <dt style={{ fontFamily: "var(--font-heading)", fontSize: "var(--text-sm)", letterSpacing: "var(--tracking-tag)", textTransform: "uppercase", color: "var(--muted-foreground)" }}>{item.rotulo}</dt>
                  <dd style={{ marginTop: 12 }}>
                    <span style={{ fontFamily: "var(--font-heading)", fontWeight: 600, fontSize: "var(--text-5xl)" }}>{item.numero === undefined ? item.texto : <AnimatedNumber value={item.numero} />}</span>
                    {item.sufixo ? <span style={{ display: "block", fontSize: "var(--text-sm)", color: "var(--muted-foreground)" }}>{item.sufixo}</span> : null}
                    <p style={{ marginTop: 12, fontSize: "var(--text-base)", color: "var(--muted-foreground)" }}>{item.apoio}</p>
                  </dd>
                </div>
              ))}
            </div>
          </div>
        </section>

        {window.Socios ? React.createElement(window.Socios) : null}
        {window.Contato ? React.createElement(window.Contato) : null}
      </main>
      <SiteFooter brandName="Síntese Labs" tagline="Venture Studio e software sob medida, construídos com método e governança." sections={[{ title: "Site", links: NAV.slice(0, 4) }]} email="erick.mendes@sinteselabs.com" />
    </>
  );
}
document.documentElement.classList.add("dark");
ReactDOM.createRoot(document.getElementById("root")).render(<App />);
