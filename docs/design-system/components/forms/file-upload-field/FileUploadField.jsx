import React from "react";
import { Label } from "../label/Label.jsx";

export function FileUploadField({ id = "curriculo", label = "Currículo em PDF", hint, error, onChange, disabled }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <Label htmlFor={id}>{label}</Label>
      <input id={id} type="file" accept="application/pdf,.pdf" disabled={disabled} onChange={(e) => onChange?.(e.target.files?.[0] ?? null)}
        aria-invalid={Boolean(error)}
        className="sl-focus-ring"
        style={{ border: "1px solid var(--input)", borderRadius: "var(--radius-md)", background: "transparent", padding: "10px", fontSize: "var(--text-base)", color: "var(--foreground)" }} />
      {hint ? <p className="sl-field-hint">{hint}</p> : null}
      {error ? <p className="sl-error-text">{error}</p> : null}
    </div>
  );
}
