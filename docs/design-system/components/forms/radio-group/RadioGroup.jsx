import React from "react";

export function RadioGroup({ className = "", children, ...props }) {
  return <div role="radiogroup" className={["sl-radio-group", className].filter(Boolean).join(" ")} style={{ display: "grid", gap: 8 }} {...props}>{children}</div>;
}
export function RadioGroupItem({ className = "", ...props }) {
  return <input type="radio" className={["sl-radio", "sl-focus-ring", className].filter(Boolean).join(" ")} {...props} />;
}
