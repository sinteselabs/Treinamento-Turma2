import type { InputHTMLAttributes } from "react";
/** @startingPoint section="Forms" subtitle="Checkbox, e.g. consent and age-gate toggles" viewport="700x100" */
export interface CheckboxProps extends InputHTMLAttributes<HTMLInputElement> {
  className?: string;
}
export declare function Checkbox(props: CheckboxProps): JSX.Element;
