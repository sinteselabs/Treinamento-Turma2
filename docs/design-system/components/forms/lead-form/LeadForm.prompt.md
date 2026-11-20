One field-driven form engine (C-06) for both pilars — Ferramenta and Consultoria differ by three fields and a submit route, not by two near-duplicate components. Pass the field list per pilar; the form renders identically.

```jsx
<LeadForm
  fields={[{ name: "nome_solicitante", label: "Nome" }, { name: "email", label: "E-mail", type: "email" }]}
  values={values} onChange={(n, v) => setValues((s) => ({ ...s, [n]: v }))}
  consent={consent} onConsentChange={setConsent} onSubmit={submit} featured
/>
```

Validation on this site always runs the same function client- and server-side — the client check is a courtesy, never the last word. Wire your own validation to `errors` (keyed by field name, plus `consentimento_lgpd`).
