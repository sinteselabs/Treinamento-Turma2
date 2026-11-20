import React, { useId } from "react";

export function FlowDiagram({ steps, className = "" }) {
  const gradId = useId();
  const positions = steps.map((_, i) => (i + 0.5) * (100 / steps.length));
  const CAMINHO = "M 50 30 C 88 60, 112 60, 150 30 C 188 0, 212 0, 250 30";
  return (
    <div className={className}>
      <div style={{ position: "relative", height: 64, display: steps.length ? "block" : "none" }}>
        <svg aria-hidden viewBox="0 0 300 60" preserveAspectRatio="none" style={{ width: "100%", height: "100%" }}>
          <defs>
            <linearGradient id={gradId} gradientUnits="userSpaceOnUse" x1="-70" y1="0" x2="0" y2="0">
              <stop offset="0%" stopColor="var(--realce-linha)" stopOpacity="0" />
              <stop offset="50%" stopColor="var(--realce-linha)" stopOpacity="1" />
              <stop offset="100%" stopColor="var(--realce-linha)" stopOpacity="0" />
              <animate attributeName="x1" from="-70" to="300" dur="3.4s" repeatCount="indefinite" />
              <animate attributeName="x2" from="0" to="370" dur="3.4s" repeatCount="indefinite" />
            </linearGradient>
          </defs>
          <path d={CAMINHO} fill="none" stroke="var(--linha-diagrama)" strokeWidth="1.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          <path d={CAMINHO} fill="none" stroke={`url(#${gradId})`} strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {positions.map((pct, i) => (
          <span key={i} aria-hidden style={{ position: "absolute", left: `${pct}%`, top: "50%", background: "var(--diagrama-no)", width: 12, height: 12, borderRadius: 9999, transform: "translate(-50%,-50%)" }} />
        ))}
      </div>
      <ol style={{ marginTop: 24, display: "grid", gap: 16, gridTemplateColumns: `repeat(${steps.length}, 1fr)`, listStyle: "none", padding: 0, textAlign: "center" }}>
        {steps.map((step, i) => (
          <li key={step.title} style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <span style={{ fontFamily: "var(--font-heading)", fontWeight: 600, fontSize: "var(--text-lg)" }}>
              <span style={{ color: "var(--muted-foreground)" }}>{i + 1}. </span>{step.title}
            </span>
            <span style={{ marginTop: 8, maxWidth: 260, fontSize: "var(--text-lg)", color: "var(--muted-foreground)" }}>{step.synthesis}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
