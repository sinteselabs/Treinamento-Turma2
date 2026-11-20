import React, { useRef } from "react";

const SOFTNESS = 14;

export function HoloCard({ children, className = "" }) {
  const ref = useRef(null);
  function onMove(e) {
    const node = ref.current;
    if (!node || e.pointerType === "touch") return;
    const rect = node.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    node.style.setProperty("--sl-x", `${x}px`);
    node.style.setProperty("--sl-y", `${y}px`);
    node.style.setProperty("--sl-bg-x", `${(x / rect.width) * 100}%`);
    node.style.setProperty("--sl-bg-y", `${(y / rect.height) * 100}%`);
    const rx = (y - rect.height / 2) / SOFTNESS;
    const ry = (rect.width / 2 - x) / SOFTNESS;
    node.style.transform = `perspective(1000px) rotateX(${rx}deg) rotateY(${ry}deg)`;
    node.dataset.inclinando = "";
  }
  function onLeave() {
    const node = ref.current;
    if (!node) return;
    delete node.dataset.inclinando;
    node.style.transform = "perspective(1000px) rotateX(0deg) rotateY(0deg)";
    node.style.setProperty("--sl-x", "50%");
    node.style.setProperty("--sl-y", "50%");
    node.style.setProperty("--sl-bg-x", "50%");
    node.style.setProperty("--sl-bg-y", "50%");
  }
  return (
    <div ref={ref} className={["sl-cartao-holo", className].filter(Boolean).join(" ")} onPointerMove={onMove} onPointerLeave={onLeave}>
      <div className="sl-cartao-holo-conteudo">{children}</div>
    </div>
  );
}
