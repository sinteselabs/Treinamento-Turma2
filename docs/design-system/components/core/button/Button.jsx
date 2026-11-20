import React from "react";

const VARIANT = {
  primary: "sl-button--primary",
  outline: "sl-button--outline",
  secondary: "sl-button--secondary",
  ghost: "sl-button--ghost",
  destructive: "sl-button--destructive",
  link: "sl-button--link",
};
const SIZE = { default: "", sm: "sl-button--sm", lg: "sl-button--lg", icon: "sl-button--icon" };

export function Button({ variant = "primary", size = "default", className = "", children, ...props }) {
  const cls = ["sl-button", "sl-focus-ring", VARIANT[variant] || VARIANT.primary, SIZE[size] || "", className]
    .filter(Boolean).join(" ");
  return <button className={cls} {...props}>{children}</button>;
}
