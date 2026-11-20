const { SectionHeader, Input, Label, RadioGroup, RadioGroupItem, FileUploadField, Textarea, Checkbox, ConfirmationDialog } = window.SNteseLabsDesignSystem_b9293d;

const ETAPAS = [
  { id: "identificacao", titulo: "Identificação" },
  { id: "perfil", titulo: "Perfil" },
  { id: "confirmacoes", titulo: "Confirmações" },
];
const AREAS = ["frontend", "backend", "design", "IA aplicada"];

function Candidatura() {
  const [step, setStep] = React.useState(0);
  const [values, setValues] = React.useState({});
  const [file, setFile] = React.useState(null);
  const [maior, setMaior] = React.useState(false);
  const [consent, setConsent] = React.useState(false);
  const [done, setDone] = React.useState(false);
  function set(name, v) { setValues((s) => ({ ...s, [name]: v })); }
  function next() { if (step < ETAPAS.length - 1) setStep(step + 1); else setDone(true); }

  return (
    <section id="candidatura" style={{ scrollMarginTop: 128, width: "100%", padding: "56px 24px" }}>
      <div style={{ margin: "0 auto", maxWidth: 720 }}>
        <SectionHeader eyebrow="Pipeline de talentos" title="Candidatura em quatro etapas"
          description="A candidatura passa por avaliação humana antes de qualquer convite." />
        <div style={{ marginTop: 40 }}>
          <ol style={{ display: "flex", justifyContent: "space-between", listStyle: "none", padding: 0, margin: 0 }}>
            {ETAPAS.map((e, i) => (
              <li key={e.id} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
                <span style={{ width: 16, height: 16, borderRadius: 9999, background: i <= step ? "var(--primary)" : "var(--muted)" }} />
                <span style={{ fontSize: 12, color: i === step ? "var(--accent-ai)" : "var(--muted-foreground)" }}>{e.titulo}</span>
              </li>
            ))}
          </ol>
          <div style={{ marginTop: 12, height: 6, borderRadius: 9999, background: "var(--muted)", overflow: "hidden" }}>
            <div style={{ height: "100%", background: "var(--primary)", width: `${(step / (ETAPAS.length - 1)) * 100}%`, transition: "width 300ms ease" }} />
          </div>

          <div className="sl-card-flutuante" style={{ marginTop: 32, padding: 40 }}>
            {step === 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                <div><Label htmlFor="nome">Nome</Label><Input id="nome" value={values.nome || ""} onChange={(e) => set("nome", e.target.value)} style={{ marginTop: 8 }} /></div>
                <div><Label htmlFor="email">E-mail</Label><Input id="email" type="email" value={values.email || ""} onChange={(e) => set("email", e.target.value)} style={{ marginTop: 8 }} /></div>
              </div>
            ) : null}
            {step === 1 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                <div>
                  <Label>Área de maior interesse</Label>
                  <RadioGroup style={{ marginTop: 12, gridTemplateColumns: "repeat(2,1fr)", display: "grid" }}>
                    {AREAS.map((a) => (
                      <label key={a} className="sl-radio-row"><RadioGroupItem name="area" checked={values.area === a} onChange={() => set("area", a)} />{a}</label>
                    ))}
                  </RadioGroup>
                </div>
                <FileUploadField hint="Somente PDF, até 5 MB." onChange={setFile} />
                <div><Label htmlFor="motivo">Por que quer entrar</Label><Textarea id="motivo" rows={3} value={values.motivo || ""} onChange={(e) => set("motivo", e.target.value)} style={{ marginTop: 8 }} /></div>
              </div>
            ) : null}
            {step === 2 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <div style={{ display: "flex", gap: 12 }}><Checkbox checked={maior} onChange={(e) => setMaior(e.target.checked)} /><Label style={{ fontWeight: 400, color: "var(--muted-foreground)" }}>Declaro ter 18 anos ou mais.</Label></div>
                <div style={{ display: "flex", gap: 12 }}><Checkbox checked={consent} onChange={(e) => setConsent(e.target.checked)} /><Label style={{ fontWeight: 400, color: "var(--muted-foreground)" }}>Autorizo o uso destes dados para a avaliação desta candidatura.</Label></div>
              </div>
            ) : null}

            <div style={{ marginTop: 40, display: "flex", justifyContent: "space-between" }}>
              <button type="button" disabled={step === 0} onClick={() => setStep(step - 1)} className="sl-button sl-button--outline sl-focus-ring" style={{ opacity: step === 0 ? 0.5 : 1 }}>Voltar</button>
              <button type="button" onClick={next} disabled={step === ETAPAS.length - 1 && (!maior || !consent)} className="sl-button sl-button--primary sl-focus-ring">
                {step === ETAPAS.length - 1 ? "Enviar candidatura" : "Próximo"}
              </button>
            </div>
          </div>
        </div>
      </div>
      <ConfirmationDialog open={done} onClose={() => { setDone(false); setStep(0); }} variant="candidatura" />
    </section>
  );
}
window.Candidatura = Candidatura;
