import type { InputHTMLAttributes } from "react";
/** @startingPoint section="Forms" subtitle="Text field, matches every input type" viewport="700x140" */
export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  className?: string;
}
export declare function Input(props: InputProps): JSX.Element;
