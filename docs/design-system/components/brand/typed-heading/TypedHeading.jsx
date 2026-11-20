import React, { useEffect, useRef, useState } from "react";

export function TypedHeading({ text, as: Tag = "h2", speed = 26, className = "" }) {
  const [visible, setVisible] = useState(0);
  const [done, setDone] = useState(false);
  const ref = useRef(null);
  const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const complete = done || reduced;

  useEffect(() => {
    const node = ref.current;
    if (!node || reduced) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      let i = 0;
      const timer = window.setInterval(() => {
        i += 1;
        setVisible(i);
        if (i >= text.length) { window.clearInterval(timer); setDone(true); }
      }, speed);
    }, { threshold: 0.4 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [text, speed, reduced]);

  return (
    <Tag ref={ref} className={className}>
      <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0,0,0,0)" }}>{text}</span>
      <span aria-hidden>{complete ? text : text.slice(0, visible)}{!complete ? <span className="sl-caret" /> : null}</span>
    </Tag>
  );
}
