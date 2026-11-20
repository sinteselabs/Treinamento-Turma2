import React from "react";
import { TypedHeading } from "../typed-heading/TypedHeading.jsx";
import { Reveal } from "../reveal/Reveal.jsx";

export function SectionHeader({ eyebrow, title, description, className = "" }) {
  return (
    <div className={className}>
      <Reveal><p style={{ fontFamily: "var(--font-heading)", fontSize: "var(--text-sm)", letterSpacing: "0.2em", textTransform: "uppercase", color: "var(--accent-ai)" }}>{eyebrow}</p></Reveal>
      <TypedHeading as="h2" text={title} className="" />
      {description ? <Reveal delay={120}><p style={{ marginTop: 24, maxWidth: 720, fontSize: "var(--text-xl)", color: "var(--muted-foreground)" }}>{description}</p></Reveal> : null}
    </div>
  );
}
