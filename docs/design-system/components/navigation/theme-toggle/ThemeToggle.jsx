import React, { useState, useEffect } from "react";

export function ThemeToggle({ className = "" }) {
  const [dark, setDark] = useState(() => typeof document !== "undefined" && document.documentElement.classList.contains("dark"));
  useEffect(() => {
    const obs = new MutationObserver(() => setDark(document.documentElement.classList.contains("dark")));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);
  function toggle() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try { localStorage.setItem("sintese-tema", next ? "dark" : "light"); } catch {}
  }
  return (
    <button type="button" onClick={toggle} aria-label={dark ? "Ativar tema claro" : "Ativar tema escuro"}
      className={["sl-focus-ring", className].filter(Boolean).join(" ")}
      style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 40, height: 40, borderRadius: 9999, border: "1px solid var(--border)", background: "transparent", color: "var(--foreground)", cursor: "pointer" }}>
      {dark ? "☀" : "☾"}
    </button>
  );
}
