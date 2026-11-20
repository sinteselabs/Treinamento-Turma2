import React from "react";

export function Label({ className = "", children, ...props }) {
  return <label className={["sl-label", className].filter(Boolean).join(" ")} {...props}>{children}</label>;
}
