import React from "react";

export function Input({ className = "", ...props }) {
  return <input className={["sl-input", "sl-focus-ring", className].filter(Boolean).join(" ")} {...props} />;
}
