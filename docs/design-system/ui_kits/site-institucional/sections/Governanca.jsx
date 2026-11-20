const { SectionHeader, FlowDiagram, StepTabs } = window.SNteseLabsDesignSystem_b9293d;

const ETAPAS = [
  { id: "descoberta", label: "Descoberta", detail: "Antes da primeira linha, o escopo é escrito e acordado: o que o software precisa fazer, para quem, com que critério de aceite e, principalmente, o que fica de fora.", synthesis: "O problema vira documento antes de virar código.", deliverables: ["Escopo escrito e aprovado antes da primeira linha", "Critérios de aceite definidos na origem, não na entrega", "Fora de escopo explícito também é acordo"] },
  { id: "arquitetura", label: "Arquitetura", detail: "Cada decisão de arquitetura vira um registro aprovado, com o contexto que a motivou, a escolha feita e as consequências aceitas.", synthesis: "Toda decisão estrutural nasce registrada.", deliverables: ["ADR por decisão: contexto, escolha e consequências", "Alternativas descartadas registradas junto com o motivo", "Mudança de decisão atualiza o registro, não só o código"] },
  { id: "entrega", label: "Entrega", detail: "A IA propõe; uma pessoa aprova. Nenhuma alteração chega à produção sem passar por revisão humana, e cada etapa deixa registro do que foi feito.", synthesis: "Nada entra sem revisão humana e sem rastro.", deliverables: ["Revisão humana obrigatória: IA propõe, pessoa aprova", "Trilha de rastreabilidade da decisão até a entrega", "Estado de cada tarefa visível durante a construção"] },
];

function Governanca() {
  const [value, setValue] = React.useState("descoberta");
  return (
    <section id="governanca" style={{ scrollMarginTop: 128, width: "100%", padding: "56px 24px" }}>
      <div style={{ margin: "0 auto", maxWidth: 1152 }}>
        <SectionHeader eyebrow="Governança de IA" title="A construção é auditável de ponta a ponta"
          description="Cada etapa de construção tem artefato e benchmark próprios. Nada fica sem rastro: a governança entra no desenho, não no fim." />
        <div style={{ marginTop: 56 }}>
          <FlowDiagram steps={ETAPAS} />
          <div style={{ marginTop: 40 }}><StepTabs steps={ETAPAS} value={value} onValueChange={setValue} /></div>
        </div>
      </div>
    </section>
  );
}
window.Governanca = Governanca;
