import React from "react";

export function PillarCard({ title, callout, support, closing, items, cta, featured = false, className = "" }) {
  return (
    <article className={["sl-card-flutuante", className].filter(Boolean).join(" ")}
      style={{ display: "flex", flexDirection: "column", padding: featured ? 40 : 32 }}>
      <h3 style={{ fontFamily: "var(--font-heading)", fontWeight: 600, letterSpacing: "-0.01em", fontSize: featured ? "var(--text-4xl)" : "var(--text-2xl)" }}>{title}</h3>
      <p style={{ marginTop: 16, color: "var(--accent-ai)", fontSize: featured ? "var(--text-xl)" : "var(--text-lg)" }}>{callout}</p>
      {support ? <p style={{ marginTop: 16, color: "var(--muted-foreground)", fontSize: "var(--text-lg)" }}>{support}</p> : null}
      {closing ? <p style={{ marginTop: 20, color: "var(--accent-ai)", fontWeight: 600, fontSize: "var(--text-2xl)" }}>{closing}</p> : null}
      {items && items.length ? (
        <ul style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 12, borderTop: "1px solid var(--borda-card)", paddingTop: 28, listStyle: "none" }}>
          {items.map((item) => (
            <li key={item} style={{ display: "flex", gap: 12, fontSize: "var(--text-lg)" }}>
              <span aria-hidden style={{ marginTop: 10, width: 6, height: 6, flexShrink: 0, borderRadius: 9999, background: "var(--accent-ai)" }} />
              {item}
            </li>
          ))}
        </ul>
      ) : null}
      {cta ? (
        <a href={cta.href} style={{
          marginTop: 32, alignSelf: "flex-start", borderRadius: "var(--radius-md)", padding: "14px 24px", fontSize: "var(--text-lg)",
          textDecoration: "none", transition: "transform 300ms ease",
          ...(featured ? { background: "var(--primary)", color: "var(--primary-foreground)", boxShadow: "var(--glow-primary)" }
            : { border: "1px solid var(--borda-card)", color: "var(--foreground)" }),
        }}>{cta.label}</a>
      ) : null}
    </article>
  );
}
