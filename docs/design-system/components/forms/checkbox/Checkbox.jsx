import React from "react";

export function Checkbox({ className = "", ...props }) {
  return <input type="checkbox" className={["sl-checkbox", "sl-focus-ring", className].filter(Boolean).join(" ")} {...props} />;
}
