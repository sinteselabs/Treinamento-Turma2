import React, { useEffect } from "react";
import { createPortal } from "react-dom";

export function Dialog({ open, onClose, children }) {
  useEffect(() => {
    if (!open) return;
    function onKey(e) { if (e.key === "Escape") onClose?.(); }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <>
      <div className="sl-dialog-overlay" onClick={onClose} />
      <div className="sl-dialog-content" role="dialog" aria-modal="true">
        <button type="button" className="sl-dialog-close sl-focus-ring" aria-label="Fechar" onClick={onClose}>✕</button>
        {children}
      </div>
    </>,
    document.body,
  );
}
export function DialogHeader({ children }) { return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>{children}</div>; }
export function DialogTitle({ children }) { return <h3 style={{ fontFamily: "var(--font-heading)", fontSize: "var(--text-2xl)", fontWeight: 600 }}>{children}</h3>; }
export function DialogDescription({ children }) { return <p style={{ fontSize: "var(--text-base)", color: "var(--muted-foreground)" }}>{children}</p>; }
export function DialogFooter({ children }) { return <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>{children}</div>; }
