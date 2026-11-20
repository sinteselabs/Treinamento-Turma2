import React, { useState, useRef, useEffect } from "react";

export function Select({ value, onValueChange, placeholder = "Selecione", options = [], className = "", disabled }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    function onDoc(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);
  const current = options.find((o) => o.value === value);
  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button type="button" disabled={disabled}
        className={["sl-select-trigger", "sl-focus-ring", className].filter(Boolean).join(" ")}
        data-placeholder={!current || undefined}
        onClick={() => setOpen((o) => !o)}>
        <span>{current ? current.label : placeholder}</span>
        <span aria-hidden style={{ opacity: 0.6 }}>▾</span>
      </button>
      {open ? (
        <div className="sl-select-content" style={{ position: "absolute", top: "calc(100% + 4px)", left: 0, right: 0 }}>
          {options.map((o) => (
            <div key={o.value} className="sl-select-item" data-active={o.value === value || undefined}
              onClick={() => { onValueChange?.(o.value); setOpen(false); }}>
              {o.label}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
