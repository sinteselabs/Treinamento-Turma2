import React, { useEffect, useRef } from "react";

export function Reveal({ children, as: Tag = "div", delay = 0, className = "" }) {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { node.classList.add("sl-esta-visivel"); return; }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      node.classList.add("sl-esta-visivel");
      observer.disconnect();
    }, { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <Tag ref={ref} data-sl-revelar="" style={{ "--sl-revelar-atraso": `${delay}ms` }} className={className}>
      {children}
    </Tag>
  );
}
