import React from "react";

export function SiteFooter({ brandName = "Síntese Labs", tagline, sections = [], email, className = "" }) {
  return (
    <footer className={className} style={{ borderTop: "1px solid var(--border)" }}>
      <div style={{ margin: "0 auto", maxWidth: 1152, display: "grid", gap: 40, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", padding: "56px 24px" }}>
        <div>
          <p style={{ fontFamily: "var(--font-heading)", fontWeight: 600, fontSize: "var(--text-base)" }}>{brandName}</p>
          {tagline ? <p style={{ marginTop: 12, maxWidth: 260, fontSize: "var(--text-sm)", color: "var(--muted-foreground)" }}>{tagline}</p> : null}
        </div>
        {sections.map((section) => (
          <nav key={section.title}>
            <h2 style={{ fontFamily: "var(--font-heading)", fontSize: "var(--text-xs)", letterSpacing: "0.16em", textTransform: "uppercase", color: "var(--muted-foreground)" }}>{section.title}</h2>
            <ul style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 10, listStyle: "none", padding: 0 }}>
              {section.links.map((link) => (
                <li key={link.href}><a href={link.href} style={{ fontSize: "var(--text-sm)", color: "var(--foreground)", textDecoration: "none" }}>{link.label}</a></li>
              ))}
            </ul>
          </nav>
        ))}
        {email ? (
          <div>
            <h2 style={{ fontFamily: "var(--font-heading)", fontSize: "var(--text-xs)", letterSpacing: "0.16em", textTransform: "uppercase", color: "var(--muted-foreground)" }}>Contato</h2>
            <a href={`mailto:${email}`} style={{ display: "block", marginTop: 16, fontSize: "var(--text-sm)", color: "var(--foreground)", textDecoration: "none" }}>{email}</a>
          </div>
        ) : null}
      </div>
      <div style={{ borderTop: "1px solid var(--border)" }}>
        <p style={{ margin: "0 auto", maxWidth: 1152, padding: "24px", fontSize: "var(--text-xs)", color: "var(--muted-foreground)" }}>© {new Date().getFullYear()} {brandName} Ltda.</p>
      </div>
    </footer>
  );
}
