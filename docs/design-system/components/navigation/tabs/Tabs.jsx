import React, { useState, Children, isValidElement, cloneElement } from "react";

export function Tabs({ defaultValue, orientation = "horizontal", className = "", children }) {
  const [value, setValue] = useState(defaultValue);
  const withCtx = (node) => {
    if (!isValidElement(node)) return node;
    if (node.type === TabsList || node.type === TabsContent) {
      return cloneElement(node, { _value: value, _setValue: setValue, _orientation: orientation });
    }
    return node;
  };
  return <div className={["sl-tabs", orientation === "vertical" ? "sl-tabs--vertical" : "sl-tabs--horizontal", className].filter(Boolean).join(" ")}>
    {Children.map(children, withCtx)}
  </div>;
}
export function TabsList({ className = "", children, _value, _setValue }) {
  return <div className={["sl-tabs-list", className].filter(Boolean).join(" ")} role="tablist">
    {Children.map(children, (child) => isValidElement(child) ? cloneElement(child, { _value, _setValue }) : child)}
  </div>;
}
export function TabsTrigger({ value, className = "", children, _value, _setValue }) {
  return <button type="button" role="tab" data-active={_value === value || undefined}
    className={["sl-tabs-trigger", "sl-focus-ring", className].filter(Boolean).join(" ")}
    onClick={() => _setValue?.(value)}>{children}</button>;
}
export function TabsContent({ value, className = "", children, _value }) {
  if (_value !== value) return null;
  return <div className={["sl-tabs-content", className].filter(Boolean).join(" ")} role="tabpanel" tabIndex={0}>{children}</div>;
}
