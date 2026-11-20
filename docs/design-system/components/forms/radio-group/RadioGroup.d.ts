import type { HTMLAttributes, InputHTMLAttributes } from "react";
/** @startingPoint section="Forms" subtitle="Single-choice group, e.g. area of interest" viewport="700x160" */
export interface RadioGroupProps extends HTMLAttributes<HTMLDivElement> {
  className?: string;
}
export declare function RadioGroup(props: RadioGroupProps): JSX.Element;
export declare function RadioGroupItem(props: InputHTMLAttributes<HTMLInputElement>): JSX.Element;
