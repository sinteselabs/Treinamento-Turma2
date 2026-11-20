import type { TextareaHTMLAttributes } from "react";
/** @startingPoint section="Forms" subtitle="Multi-line field, sizes with content" viewport="700x160" */
export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  className?: string;
}
export declare function Textarea(props: TextareaProps): JSX.Element;
