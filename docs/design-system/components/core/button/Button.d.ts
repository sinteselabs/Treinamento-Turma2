import type { ReactNode, ButtonHTMLAttributes } from "react";

/**
 * @startingPoint section="Core" subtitle="Primary action, six variants, four sizes" viewport="700x260"
 */
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Visual weight. `primary` carries the brand glow (violet in dark, Brown Core in light). */
  variant?: "primary" | "outline" | "secondary" | "ghost" | "destructive" | "link";
  size?: "default" | "sm" | "lg" | "icon";
  className?: string;
  children?: ReactNode;
}
export declare function Button(props: ButtonProps): JSX.Element;
