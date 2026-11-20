import React from "react";

export function StepTabs({ steps, value, onValueChange, className = "" }) {
  const active = steps.find((s) => s.id === value) ?? steps[0];
  return (
    <div className={className} style={{ display: "flex", gap: 32, flexDirection: "column" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12, width: 224 }}>
        {steps.map((step) => (
          <button key={step.id} type="button" className="sl-step-tab sl-focus-ring" data-active={step.id === active.id}
            onClick={() => onValueChange?.(step.id)}><span className="sl-step-tab-label">{step.label}</span></button>
        ))}
      </div>
      <div className="sl-card-flutuante" style={{ padding: 32, flex: 1 }}>
        <p style={{ maxWidth: 640, fontSize: "var(--text-xl)" }}>{active.detail}</p>
        {active.deliverables ? (
          <ul style={{ marginTop: 28, display: "flex", flexDirection: "column", gap: 16, listStyle: "none", padding: 0 }}>
            {active.deliverables.map((d) => (
              <li key={d} style={{ display: "flex", gap: 12, fontSize: "var(--text-lg)", color: "var(--muted-foreground)" }}>
                <span aria-hidden style={{ color: "var(--accent-ai)" }}>✓</span>{d}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
