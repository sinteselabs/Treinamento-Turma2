import React from "react";

const CTA_STYLE = {
  primario: { background: "var(--primary)", color: "var(--primary-foreground)", boxShadow: "var(--glow-primary)" },
  secundario: { border: "1px solid var(--border)", color: "var(--foreground)", background: "transparent" },
  terciario: { border: "1px solid var(--border)", color: "var(--muted-foreground)", background: "transparent" },
};

export function HeroShell({ eyebrow, title = [], subtitle, ctas = [], pills = [], background }) {
  return (
    <section style={{ position: "relative", display: "flex", minHeight: "78vh", width: "100%", flexDirection: "column", alignItems: "center", justifyContent: "center", overflow: "hidden", padding: "96px 24px" }}>
      {background}
      <div style={{ position: "relative", zIndex: 1, display: "flex", maxWidth: 720, flexDirection: "column", alignItems: "center", textAlign: "center" }}>
        <p style={{ fontFamily: "var(--font-heading)", fontSize: "var(--text-xs)", letterSpacing: "var(--tracking-eyebrow)", textTransform: "uppercase", color: "var(--accent-ai)" }}>{eyebrow}</p>
        <h1 style={{ marginTop: 24, fontFamily: "var(--font-heading)", fontSize: "var(--text-6xl)", fontWeight: 700, letterSpacing: "-0.01em" }}>
          {title.map((line, i) => <span key={line} style={{ display: "block", color: i > 0 ? "var(--muted-foreground)" : undefined }}>{line}</span>)}
        </h1>
        {subtitle ? <p style={{ marginTop: 24, maxWidth: 640, fontSize: "var(--text-lg)", color: "var(--muted-foreground)" }}>{subtitle}</p> : null}
        {ctas.length ? (
          <div style={{ marginTop: 40, display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center" }}>
            {ctas.map((cta) => (
              <a key={cta.label} href={cta.href} style={{ display: "inline-flex", alignItems: "center", borderRadius: "var(--radius-md)", padding: "14px 24px", fontSize: "var(--text-sm)", textDecoration: "none", ...(CTA_STYLE[cta.variant] || CTA_STYLE.secundario) }}>{cta.label}</a>
            ))}
          </div>
        ) : null}
        {pills.length ? (
          <ul style={{ marginTop: 48, display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center", listStyle: "none", padding: 0 }}>
            {pills.map((p) => <li key={p} style={{ borderRadius: 9999, border: "1px solid var(--border)", padding: "6px 14px", fontSize: "var(--text-xs)", color: "var(--muted-foreground)" }}>{p}</li>)}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
