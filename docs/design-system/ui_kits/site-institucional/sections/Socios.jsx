const { SectionHeader, HoloCard } = window.SNteseLabsDesignSystem_b9293d;

const SOCIOS = [
  { nome: "Erick Cardoso Mendes", foto: "../../assets/photos/erick.webp", atuacao: "Cofundador. Cientista de dados, pesquisador em IA e Inovação.", bio: "Atua na interseção entre tecnologia, ciência e negócios, desenvolvendo soluções de IA para problemas complexos e orientados por dados." },
  { nome: "Luís Felipe Nicolau", foto: "../../assets/photos/luis.webp", atuacao: "Cofundador. Engenheiro de Software, Tech Founder, Investidor anjo e Tech Advisor.", bio: "Atua na criação e evolução de produtos de tecnologia, conectando engenharia, estratégia e visão de negócio." },
];

function Socios() {
  return (
    <section id="socios" style={{ scrollMarginTop: 128, width: "100%", padding: "56px 24px" }}>
      <div style={{ margin: "0 auto", maxWidth: 1152 }}>
        <SectionHeader eyebrow="Quem constrói" title="Dois founders e diversos squads"
          description="A Síntese é operada por quem escreve o código, constrói o produto e aplica inovação." />
        <div style={{ marginTop: 56, display: "grid", gap: 32, gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
          {SOCIOS.map((s) => (
            <HoloCard key={s.nome}>
              <div style={{ padding: 40 }}>
                <div className="sl-moldura-foto" style={{ width: 144, height: 144, margin: "0 auto" }}>
                  <img src={s.foto} alt={`Retrato de ${s.nome}`} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                </div>
                <h3 style={{ marginTop: 24, textAlign: "center", fontFamily: "var(--font-heading)", fontWeight: 600, fontSize: "var(--text-2xl)" }}>{s.nome}</h3>
                <p style={{ marginTop: 24, fontFamily: "var(--font-heading)", fontWeight: 600, fontSize: "var(--text-lg)", color: "var(--muted-foreground)" }}>{s.atuacao}</p>
                <p style={{ marginTop: 36, fontSize: "var(--text-base)", color: "var(--muted-foreground)" }}>{s.bio}</p>
              </div>
            </HoloCard>
          ))}
        </div>
        <a href="/comunidade" className="sl-cartao-comunidade" style={{ marginTop: 32, display: "flex", flexDirection: "column", gap: 20, padding: 40, textDecoration: "none", color: "var(--card-foreground)" }}>
          <p style={{ fontFamily: "var(--font-heading)", fontWeight: 600, fontSize: "var(--text-xl)" }}>Cada produto tem um squad dedicado</p>
          <p style={{ color: "var(--muted-foreground)" }}>A comunidade é por onde entra quem quer construir junto. →</p>
        </a>
      </div>
    </section>
  );
}
window.Socios = Socios;
