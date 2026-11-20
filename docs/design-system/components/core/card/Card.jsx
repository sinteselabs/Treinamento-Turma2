import React from "react";

export function Card({ className = "", size = "default", children, ...props }) {
  return <div className={["sl-card", className].filter(Boolean).join(" ")} data-size={size} {...props}>{children}</div>;
}
export function CardHeader({ className = "", ...props }) {
  return <div className={["sl-card-header", className].filter(Boolean).join(" ")} {...props} />;
}
export function CardTitle({ className = "", ...props }) {
  return <div className={["sl-card-title", className].filter(Boolean).join(" ")} {...props} />;
}
export function CardDescription({ className = "", ...props }) {
  return <div className={["sl-card-description", className].filter(Boolean).join(" ")} {...props} />;
}
export function CardContent({ className = "", ...props }) {
  return <div className={["sl-card-content", className].filter(Boolean).join(" ")} {...props} />;
}
export function CardFooter({ className = "", ...props }) {
  return <div className={["sl-card-footer", className].filter(Boolean).join(" ")} {...props} />;
}
