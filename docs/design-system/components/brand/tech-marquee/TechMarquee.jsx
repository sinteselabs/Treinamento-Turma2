import React from "react";
import { TECH_LOGOS } from "./techLogos.js";

function Chip({ logo }) {
  return (
    <span className="sl-chip-stack">
      <svg viewBox={logo.viewBox} width="18" height="18" aria-hidden><path d={logo.d} fill={logo.color} /></svg>
      <span style={{ fontSize: "var(--text-sm)", color: "var(--foreground)" }}>{logo.name}</span>
    </span>
  );
}

export function TechMarquee({ logos = TECH_LOGOS, className = "" }) {
  return (
    <div className={["sl-marquee-janela", className].filter(Boolean).join(" ")}>
      <div className="sl-marquee-pista">{logos.map((l) => <Chip key={l.name} logo={l} />)}</div>
      <div className="sl-marquee-pista" aria-hidden>{logos.map((l) => <Chip key={l.name + "-2"} logo={l} />)}</div>
    </div>
  );
}
