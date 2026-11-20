import React from "react";

export function FormTabSwitcher({ options, value, onChange, className = "" }) {
  return (
    <div role="group" aria-label="Escolha do formulário" className={className}
      style={{ display: "flex", gap: 8, borderRadius: 9999, border: "1px solid var(--borda-card)", padding: 6 }}>
      {options.map((opt) => (
        <button key={opt.value} type="button" aria-pressed={value === opt.value} onClick={() => onChange?.(opt.value)}
          className="sl-focus-ring"
          style={{
            flex: 1, borderRadius: 9999, border: "none", padding: "10px 16px", fontFamily: "var(--font-heading)", fontSize: "var(--text-base)", cursor: "pointer",
            background: value === opt.value ? "var(--primary)" : "transparent",
            color: value === opt.value ? "var(--primary-foreground)" : "var(--muted-foreground)",
          }}>{opt.label}</button>
      ))}
    </div>
  );
}
