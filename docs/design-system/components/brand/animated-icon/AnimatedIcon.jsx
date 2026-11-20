import React from "react";

const BASE = { xmlns: "http://www.w3.org/2000/svg", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" };

const KINDS = {
  pin: () => <g className="sl-icone-flutua"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" /><circle cx="12" cy="10" r="3" /></g>,
  contract: () => <>
    <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
    <path d="M14 2v4a2 2 0 0 0 2 2h4" />
    <path className="sl-icone-escreve" style={{ "--sl-comprimento": 2 }} d="M10 9H8" />
    <path className="sl-icone-escreve" style={{ "--sl-comprimento": 8, animationDelay: "0.28s" }} d="M16 13H8" />
    <path className="sl-icone-escreve" style={{ "--sl-comprimento": 8, animationDelay: "0.56s" }} d="M16 17H8" />
  </>,
  approval: () => <>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path className="sl-icone-check" d="m16 11 2 2 4-4" />
  </>,
  eye: () => <g className="sl-icone-pisca"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" /><circle cx="12" cy="12" r="3" /></g>,
  clock: () => <>
    <circle cx="12" cy="12" r="10" />
    <path className="sl-icone-ponteiro" style={{ animationDuration: "10s" }} d="M12 12V6" />
    <path className="sl-icone-ponteiro" style={{ animationDuration: "60s" }} d="m12 12 4 2" />
  </>,
  loop: () => <>
    <path d="m17 2 4 4-4 4" />
    <path className="sl-icone-laco" d="M3 11v-1a4 4 0 0 1 4-4h14" />
    <path d="m7 22-4-4 4-4" />
    <path className="sl-icone-laco" d="M21 13v1a4 4 0 0 1-4 4H3" />
  </>,
  wallet: () => <g className="sl-icone-ajusta">
    <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
    <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
  </g>,
  question: () => <>
    <path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" />
    <path className="sl-icone-pergunta" d="M9.1 9a3 3 0 0 1 5.82 1c0 2-3 3-3 3" />
    <path className="sl-icone-pergunta-ponto" d="M12 17h.01" />
  </>,
};

export function AnimatedIcon({ kind, className = "", ...props }) {
  const Body = KINDS[kind];
  if (!Body) return null;
  return <svg {...BASE} className={className} {...props}><Body /></svg>;
}
