import type { LabelHTMLAttributes, ReactNode } from "react";
/** @startingPoint section="Forms" subtitle="Field label" viewport="700x80" */
export interface LabelProps extends LabelHTMLAttributes<HTMLLabelElement> {
  className?: string;
  children?: ReactNode;
}
export declare function Label(props: LabelProps): JSX.Element;
