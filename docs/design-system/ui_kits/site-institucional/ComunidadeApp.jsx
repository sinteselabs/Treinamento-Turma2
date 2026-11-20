const { SiteHeader, SiteFooter, HeroShell, ParticleField, SectionHeader, TechMarquee } = window.SNteseLabsDesignSystem_b9293d;

const NAV = [
  { label: "O que é", href: "#venture-studio" }, { label: "Quem procuramos", href: "#perfis" },
  { label: "Stack", href: "#stack" }, { label: "Candidatura", href: "#candidatura" }, { label: "Landing", href: "index.html" },
];
const ALOCACOES = [
  { tag: "Hub de Inovação", title: "Fundador de Produto", text: "Quem entra em um squad de produto da casa constrói com participação no resultado daquele produto." },
  { tag: "Software as a Product", title: "Alocação por Projeto", text: "Quem entra em um squad de projeto sob escopo constrói software personalizado para empresas modernas." },
];
const PERFIS = [
  { title: "Quem está começando", text: "Entra com acompanhamento e sai com produto em produção no portfólio." },
  { title: "Dev experiente", text: "Assume as decisões difíceis de arquitetura e puxa a régua técnica do squad." },
  { title: "Design de produto", text: "Desenha fluxo e interface de produto que vai ao ar, junto de quem constrói." },
  { title: "Tech lead", text: "Organiza o squad, protege o escopo acordado e mantém a rastreabilidade." },
  { title: "Engenharia de nuvem", text: "Cuida de infraestrutura, custo e escala do que sobe, do primeiro deploy em diante." },
  { title: "Arquitetura de dados", text: "Modela o dado que sustenta o produto, da ingestão às camadas de IA." },
  { title: "DevOps e confiabilidade", text: "Constrói o caminho entre commit e produção, com observabilidade em cada etapa." },
  { title: "IA aplicada", text: "Trabalha o contexto, a avaliação e os limites do que os modelos entregam em produção." },
];
const FRENTES = [
  { title: "A stack", text: "Como cada ferramenta entra no fluxo real de construção, e por que ela está ali." },
  { title: "A engenharia", text: "Escopo acordado antes, decisão registrada durante, revisão humana em cada etapa." },
];
const DISCORD = "https://discord.gg/5vz4nBVSGv";

function ComunidadeApp() {
  return (
    <>
      <SiteHeader brandName="Síntese Labs" navItems={NAV} ctaLabel="Falar com a Síntese" ctaHref="#candidatura" logoDark="../../assets/logos/marca-dark-96.png" logoLight="../../assets/logos/marca-light-96.png" />
      <main>
        <HeroShell eyebrow="Comunidade" title={["Squads que constroem", "produto de verdade."]}
          subtitle="A Síntese constrói produtos próprios e software sob medida. Cada produto tem um squad dedicado, agrupado por expertises."
          ctas={[{ label: "Entrar na comunidade", href: "#candidatura", variant: "primario" }, { label: "Acompanhe nosso Discord", href: DISCORD, variant: "secundario" }]}
          background={<ParticleField />} />

        <section id="venture-studio" style={{ scrollMarginTop: 128, width: "100%", padding: "56px 24px" }}>
          <div style={{ margin: "0 auto", maxWidth: 1152 }}>
            <SectionHeader eyebrow="O que é a Síntese" title="Um Venture Studio que constrói o próprio produto" description="A comunidade é o nosso pipeline de talentos e o nosso laboratório de inovação." />
            <div style={{ marginTop: 56, display: "grid", gap: 28, gridTemplateColumns: "repeat(auto-fit, minmax(280px,1fr))" }}>
              {ALOCACOES.map((a) => (
                <article key={a.title} className="sl-card-flutuante" style={{ padding: 40 }}>
                  <p style={{ fontFamily: "var(--font-heading)", fontSize: "var(--text-sm)", letterSpacing: "var(--tracking-tag)", textTransform: "uppercase", color: "var(--accent-ai)" }}>{a.tag}</p>
                  <h3 style={{ marginTop: 16, fontFamily: "var(--font-heading)", fontWeight: 600, fontSize: "var(--text-2xl)" }}>{a.title}</h3>
                  <p style={{ marginTop: 16, fontSize: "var(--text-lg)", color: "var(--muted-foreground)" }}>{a.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="perfis" style={{ scrollMarginTop: 128, width: "100%", padding: "56px 24px" }}>
          <div style={{ margin: "0 auto", maxWidth: 1152 }}>
            <SectionHeader eyebrow="Quem procuramos" title="Um squad não se monta só com devs" description="Produto que vai ao ar precisa de perfis diferentes na mesma mesa." />
            <div style={{ marginTop: 56, display: "grid", gap: 20, gridTemplateColumns: "repeat(auto-fit, minmax(220px,1fr))" }}>
              {PERFIS.map((p) => (
                <article key={p.title} className="sl-card-flutuante" style={{ padding: 24 }}>
                  <h3 style={{ fontFamily: "var(--font-heading)", fontWeight: 600, fontSize: "var(--text-lg)" }}>{p.title}</h3>
                  <p style={{ marginTop: 12, fontSize: "var(--text-base)", color: "var(--muted-foreground)" }}>{p.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="stack" style={{ scrollMarginTop: 128, width: "100%", padding: "56px 24px" }}>
          <div style={{ margin: "0 auto", maxWidth: 1152 }}>
            <SectionHeader eyebrow="Tech Stack" title="A stack que os squads operam" description="Nada de ferramenta escolhida por moda. Esta é a stack em que os produtos da casa já rodam." />
            <div style={{ marginTop: 40 }}><TechMarquee /></div>
          </div>
        </section>

        <section id="treinamento" style={{ scrollMarginTop: 128, width: "100%", padding: "56px 24px" }}>
          <div style={{ margin: "0 auto", maxWidth: 1152 }}>
            <SectionHeader eyebrow="Formação" title="Sessões ao vivo, com apoio total" description="Quem entra na comunidade participa de sessões ao vivo para aprender o método da Síntese." />
            <div style={{ marginTop: 56, display: "grid", gap: 28, gridTemplateColumns: "repeat(auto-fit, minmax(280px,1fr))" }}>
              {FRENTES.map((f) => (
                <article key={f.title} className="sl-card-flutuante" style={{ padding: 32 }}>
                  <h3 style={{ fontFamily: "var(--font-heading)", fontWeight: 600, fontSize: "var(--text-xl)" }}>{f.title}</h3>
                  <p style={{ marginTop: 16, fontSize: "var(--text-lg)", color: "var(--muted-foreground)" }}>{f.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {window.Candidatura ? React.createElement(window.Candidatura) : null}

        <section style={{ width: "100%", padding: "8px 24px 56px" }}>
          <div style={{ margin: "0 auto", maxWidth: 1152 }}>
            <div className="sl-cartao-comunidade" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 24, padding: 48 }}>
              <div>
                <h2 style={{ fontFamily: "var(--font-heading)", fontWeight: 600, fontSize: "var(--text-3xl)" }}>A porta aberta continua aberta</h2>
                <p style={{ marginTop: 12, maxWidth: 480, fontSize: "var(--text-lg)", color: "var(--muted-foreground)" }}>O Discord da Síntese não pede formulário e não passa por avaliação.</p>
              </div>
              <a href={DISCORD} target="_blank" rel="noopener noreferrer" style={{ borderRadius: "var(--radius-md)", background: "var(--primary)", color: "var(--primary-foreground)", padding: "14px 24px", textDecoration: "none", boxShadow: "var(--glow-primary)" }}>Entrar no Discord</a>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter brandName="Síntese Labs" tagline="Venture Studio e software sob medida, construídos com método e governança." sections={[{ title: "Comunidade", links: NAV.slice(0, 4) }]} email="erick.mendes@sinteselabs.com" />
    </>
  );
}
document.documentElement.classList.add("dark");
ReactDOM.createRoot(document.getElementById("root")).render(<ComunidadeApp />);
