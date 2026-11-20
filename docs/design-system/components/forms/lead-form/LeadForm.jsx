import React from "react";
import { Label } from "../label/Label.jsx";
import { Input } from "../input/Input.jsx";
import { Textarea } from "../textarea/Textarea.jsx";
import { Select } from "../select/Select.jsx";
import { Checkbox } from "../checkbox/Checkbox.jsx";
import { Button } from "../../core/button/Button.jsx";

export function LeadForm({ fields, consentLabel = "Autorizo o uso destes dados para o retorno deste contato.", submitLabel = "Enviar", values = {}, onChange, consent = false, onConsentChange, onSubmit, errors = {}, submitting = false, featured = false }) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit?.(); }} style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div style={{ display: "grid", gap: 24, gridTemplateColumns: "repeat(2, minmax(0,1fr))" }}>
        {fields.map((field) => (
          <div key={field.name} style={{ display: "flex", flexDirection: "column", gap: 8, gridColumn: field.wide ? "1 / -1" : undefined }}>
            <Label htmlFor={field.name}>{field.label}{field.optional ? <span style={{ fontSize: 13 }}> (opcional)</span> : null}</Label>
            {field.type === "textarea" ? (
              <Textarea id={field.name} rows={3} value={values[field.name] ?? ""} onChange={(e) => onChange?.(field.name, e.target.value)} />
            ) : field.type === "select" ? (
              <Select value={values[field.name] ?? ""} onValueChange={(v) => onChange?.(field.name, v)} options={field.options ?? []} />
            ) : (
              <Input id={field.name} type={field.type ?? "text"} value={values[field.name] ?? ""} onChange={(e) => onChange?.(field.name, e.target.value)} />
            )}
            {errors[field.name] ? <p className="sl-error-text">{errors[field.name]}</p> : null}
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
        <Checkbox id="consentimento" checked={consent} onChange={(e) => onConsentChange?.(e.target.checked)} style={{ marginTop: 4 }} />
        <Label htmlFor="consentimento" style={{ fontWeight: 400, color: "var(--muted-foreground)" }}>{consentLabel}</Label>
      </div>
      {errors.consentimento_lgpd ? <p className="sl-error-text">{errors.consentimento_lgpd}</p> : null}
      <Button type="submit" variant={featured ? "primary" : "outline"} size="lg" disabled={submitting} style={{ alignSelf: "flex-start" }}>
        {submitting ? "Enviando…" : submitLabel}
      </Button>
    </form>
  );
}
