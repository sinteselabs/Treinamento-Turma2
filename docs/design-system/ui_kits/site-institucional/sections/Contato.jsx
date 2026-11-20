const { SectionHeader, LeadForm, FormTabSwitcher, ConfirmationDialog } = window.SNteseLabsDesignSystem_b9293d;

const CAMPOS_FERRAMENTA = [
  { name: "nome_solicitante", label: "Nome" },
  { name: "email", label: "E-mail", type: "email" },
  { name: "empresa", label: "Empresa" },
  { name: "telefone", label: "Telefone", type: "tel", optional: true },
  { name: "tipo_ferramenta_desejada", label: "Ferramenta desejada", type: "textarea", wide: true },
  { name: "mensagem", label: "Mensagem", type: "textarea", wide: true, optional: true },
];
const CAMPOS_CONSULTORIA = [
  { name: "nome_solicitante", label: "Nome" },
  { name: "email", label: "E-mail", type: "email" },
  { name: "empresa", label: "Empresa" },
  { name: "telefone", label: "Telefone", type: "tel", optional: true },
  { name: "tamanho_time", label: "Tamanho do time", type: "select", options: [{ value: "1-5", label: "De 1 a 5 pessoas" }, { value: "6-20", label: "De 6 a 20 pessoas" }, { value: "21-50", label: "De 21 a 50 pessoas" }] },
  { name: "mensagem", label: "Mensagem", type: "textarea", wide: true, optional: true },
];

function useLeadForm() {
  const [values, setValues] = React.useState({});
  const [consent, setConsent] = React.useState(false);
  const [errors, setErrors] = React.useState({});
  const [done, setDone] = React.useState(false);
  function onChange(name, v) { setValues((s) => ({ ...s, [name]: v })); setErrors((e) => ({ ...e, [name]: undefined })); }
  function submit(fields) {
    const nextErrors = {};
    fields.forEach((f) => { if (!f.optional && !values[f.name]) nextErrors[f.name] = "Campo obrigatório."; });
    if (!consent) nextErrors.consentimento_lgpd = "É preciso autorizar o uso dos dados para enviar.";
    if (Object.keys(nextErrors).length) { setErrors(nextErrors); return; }
    setDone(true);
  }
  return { values, onChange, consent, setConsent, errors, submit, done, setDone };
}

function Contato() {
  const [active, setActive] = React.useState("ferramenta");
  const ferramenta = useLeadForm();
  const consultoria = useLeadForm();
  return (
    <section id="contato" style={{ scrollMarginTop: 128, width: "100%", padding: "56px 24px" }}>
      <div style={{ margin: "0 auto", maxWidth: 1152 }}>
        <SectionHeader eyebrow="Contato" title="Dois caminhos para começar"
          description="Ferramenta sob medida para quem precisa de software próprio. Consultoria de Produção para quem quer a equipe operando com inteligência no dia a dia." />
        <div style={{ marginTop: 40 }}>
          <div className="sl-only-mobile" style={{ marginBottom: 32, maxWidth: 420 }}>
            <FormTabSwitcher value={active} onChange={setActive} options={[{ value: "ferramenta", label: "Ferramenta sob medida" }, { value: "consultoria", label: "Consultoria de Produção" }]} />
          </div>
          <div style={{ display: "grid", gap: 32, gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))" }}>
            <div className="sl-card-flutuante" style={{ padding: 40, display: active === "ferramenta" ? "block" : "none" }}>
              <h3 style={{ fontFamily: "var(--font-heading)", fontWeight: 600, fontSize: "var(--text-3xl)" }}>Ferramenta sob medida</h3>
              <p style={{ marginTop: 16, marginBottom: 36, fontSize: "var(--text-lg)", color: "var(--muted-foreground)" }}>Software próprio, do escopo acordado até a produção.</p>
              <LeadForm featured fields={CAMPOS_FERRAMENTA} {...ferramenta} onSubmit={() => ferramenta.submit(CAMPOS_FERRAMENTA)} />
            </div>
            <div className="sl-card-flutuante" style={{ padding: 40, display: active === "consultoria" ? "block" : "none" }}>
              <h3 style={{ fontFamily: "var(--font-heading)", fontWeight: 600, fontSize: "var(--text-2xl)" }}>Consultoria de Produção</h3>
              <p style={{ marginTop: 16, marginBottom: 36, fontSize: "var(--text-lg)", color: "var(--muted-foreground)" }}>O ambiente de produção e a disciplina para operar o método no dia a dia.</p>
              <LeadForm fields={CAMPOS_CONSULTORIA} {...consultoria} onSubmit={() => consultoria.submit(CAMPOS_CONSULTORIA)} />
            </div>
          </div>
        </div>
      </div>
      <ConfirmationDialog open={ferramenta.done} onClose={() => ferramenta.setDone(false)} variant="lead" />
      <ConfirmationDialog open={consultoria.done} onClose={() => consultoria.setDone(false)} variant="lead" />
      <style>{`@media (min-width: 1024px){ .sl-only-mobile{ display:none } }`}</style>
    </section>
  );
}
window.Contato = Contato;
