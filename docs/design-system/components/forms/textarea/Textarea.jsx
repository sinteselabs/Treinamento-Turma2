import React from "react";

export function Textarea({ className = "", ...props }) {
  return <textarea className={["sl-textarea", "sl-focus-ring", className].filter(Boolean).join(" ")} {...props} />;
}
