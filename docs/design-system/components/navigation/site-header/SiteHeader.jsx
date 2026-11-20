import React, { useState, useEffect } from "react";
import { ThemeToggle } from "../theme-toggle/ThemeToggle.jsx";

export function SiteHeader({ brandName = "Síntese Labs", navItems = [], ctaLabel, ctaHref = "#", logoDark, logoLight, className = "" }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    function onKey(e) { if (e.key === "Escape") setOpen(false); }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <header className={className} style={{ position: "sticky", top: 0, zIndex: 50, padding: "16px 16px 0" }}>
      <div style={{ margin: "0 auto", maxWidth: 1280 }}>
        <div className="sl-ilha-nav" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24, padding: "12px 20px" }}>
          <a href="/" style={{ display: "flex", alignItems: "center", gap: 12, flexShrink: 0, textDecoration: "none", color: "var(--foreground)" }}>
            {logoDark || logoLight ? <img src={logoDark || logoLight} alt="" width={36} height={36} style={{ borderRadius: 8 }} /> : null}
            <span style={{ fontFamily: "var(--font-heading)", fontWeight: 600, fontSize: "var(--text-base)" }}>{brandName}</span>
          </a>
          <nav aria-label="Navegação principal" style={{ display: window.innerWidth < 768 ? "none" : "block" }}>
            <ul style={{ display: "flex", alignItems: "center", gap: 40, listStyle: "none", margin: 0, padding: 0 }}>
              {navItems.map((item) => (
                <li key={item.href}><a href={item.href} style={{ fontSize: "var(--text-sm)", color: "var(--muted-foreground)", textDecoration: "none" }}>{item.label}</a></li>
              ))}
            </ul>
          </nav>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
            {ctaLabel ? <a href={ctaHref} style={{ borderRadius: 9999, background: "var(--primary)", color: "var(--primary-foreground)", padding: "10px 20px", fontSize: "var(--text-sm)", textDecoration: "none", boxShadow: "var(--glow-primary)" }}>{ctaLabel}</a> : null}
            <ThemeToggle />
            <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={open ? "Fechar menu" : "Abrir menu"}
              className="sl-focus-ring"
              style={{ display: "inline-flex", width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 9999, border: "1px solid var(--border)", background: "transparent", color: "var(--foreground)", cursor: "pointer" }}>
              {open ? "✕" : "☰"}
            </button>
          </div>
        </div>
        {open ? (
          <div className="sl-painel-nav" style={{ marginTop: 12, padding: 16 }}>
            <ul style={{ display: "flex", flexDirection: "column", gap: 4, listStyle: "none", margin: 0, padding: 0 }}>
              {navItems.map((item) => (
                <li key={item.href}><a href={item.href} onClick={() => setOpen(false)} style={{ display: "block", borderRadius: 12, padding: "12px", fontSize: "var(--text-base)", color: "var(--foreground)", textDecoration: "none" }}>{item.label}</a></li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </header>
  );
}
