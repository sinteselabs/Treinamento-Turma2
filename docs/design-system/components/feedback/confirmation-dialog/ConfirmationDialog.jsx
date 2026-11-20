import React from "react";
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "../../feedback/dialog/Dialog.jsx";
import { Button } from "../../core/button/Button.jsx";

const TEXTS = {
  lead: { title: "Envio registrado", description: "O retorno vem pelo e-mail informado." },
  candidatura: { title: "Candidatura recebida", description: "Obrigado pelo interesse. Você receberá um retorno por e-mail." },
};

export function ConfirmationDialog({ open, onClose, variant = "lead" }) {
  const text = TEXTS[variant] ?? TEXTS.lead;
  return (
    <Dialog open={open} onClose={onClose}>
      <DialogHeader>
        <span aria-hidden style={{ display: "inline-flex", width: 48, height: 48, alignItems: "center", justifyContent: "center", borderRadius: 9999, background: "var(--primary)", color: "var(--primary-foreground)", fontSize: 20 }}>✓</span>
        <DialogTitle>{text.title}</DialogTitle>
        <DialogDescription>{text.description}</DialogDescription>
      </DialogHeader>
      <DialogFooter><Button onClick={onClose}>Fechar</Button></DialogFooter>
    </Dialog>
  );
}
