import React from "react";

export function TopicCard({ icon: Icon, title, description, className = "" }) {
  return (
    <article className={["sl-card-flutuante", className].filter(Boolean).join(" ")} style={{ display: "flex", flexDirection: "column", padding: 28 }}>
      {Icon ? <Icon style={{ width: 24, height: 24, color: "var(--accent-ai)" }} aria-hidden /> : null}
      <h3 style={{ marginTop: 16, fontFamily: "var(--font-heading)", fontWeight: 600, fontSize: "var(--text-2xl)", letterSpacing: "-0.01em" }}>{title}</h3>
      <p style={{ marginTop: 8, fontSize: "var(--text-lg)", color: "var(--muted-foreground)" }}>{description}</p>
    </article>
  );
}
