import React, { useEffect, useRef } from "react";

const FORMATTER = new Intl.NumberFormat("pt-BR");
function format(v, sep) { return sep ? FORMATTER.format(v) : String(v); }
function ease(t) { return 1 - (1 - t) ** 3; }

export function AnimatedNumber({ value, duration = 1500, thousands = true, className = "" }) {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    node.textContent = format(0, thousands);
    node.dataset.contando = "";
    let frame = 0;
    let start = null;
    function step(now) {
      start ??= now;
      const t = Math.min((now - start) / duration, 1);
      node.textContent = format(Math.round(value * ease(t)), thousands);
      if (t < 1) frame = requestAnimationFrame(step);
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      delete node.dataset.contando;
      frame = requestAnimationFrame(step);
    }, { threshold: 0.4 });
    observer.observe(node);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [value, duration, thousands]);
  return (
    <>
      <span ref={ref} className={["sl-numero-prova", className].filter(Boolean).join(" ")} aria-hidden>{format(value, thousands)}</span>
      <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0,0,0,0)" }}>{format(value, thousands)}</span>
    </>
  );
}
