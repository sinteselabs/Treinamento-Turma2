import React from "react";

export function CompareToggle({ negative, positive, className = "" }) {
  return (
    <div className={className} style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", gap: 24, alignItems: "stretch" }}>
      <article className="sl-card-flutuante" style={{ padding: "20px 24px" }}>
        <p style={{ display: "flex", alignItems: "center", gap: 8, fontFamily: "var(--font-heading)", fontSize: "var(--text-sm)", letterSpacing: "0.16em", textTransform: "uppercase", color: "var(--compare-negativo)" }}>✕ Como é hoje</p>
        <h4 style={{ marginTop: 8, fontFamily: "var(--font-heading)", fontWeight: 600, fontSize: "var(--text-xl)" }}>{negative.title}</h4>
        <p style={{ marginTop: 6, fontSize: "var(--text-lg)", color: "var(--muted-foreground)" }}>{negative.support}</p>
      </article>
      <div aria-hidden style={{ width: 2, alignSelf: "center", height: "70%", background: "var(--corda)", opacity: 0.5 }} />
      <article className="sl-card-flutuante" style={{ padding: "20px 24px" }}>
        <p style={{ display: "flex", alignItems: "center", gap: 8, fontFamily: "var(--font-heading)", fontSize: "var(--text-sm)", letterSpacing: "0.16em", textTransform: "uppercase", color: "var(--compare-positivo)" }}>✓ Com a Síntese</p>
        <h4 style={{ marginTop: 8, fontFamily: "var(--font-heading)", fontWeight: 600, fontSize: "var(--text-xl)" }}>{positive.title}</h4>
        <p style={{ marginTop: 6, fontSize: "var(--text-lg)", color: "var(--muted-foreground)" }}>{positive.support}</p>
      </article>
    </div>
  );
}
