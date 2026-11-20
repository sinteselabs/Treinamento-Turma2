import type { ReactNode } from "react";
/** @startingPoint section="Brand" subtitle="Fades + lifts content into view, once, on scroll" viewport="700x140" */
export interface RevealProps {
  children?: ReactNode;
  as?: "div" | "li" | "article" | "section";
  /** Stagger siblings with this, in ms. */
  delay?: number;
  className?: string;
}
export declare function Reveal(props: RevealProps): JSX.Element;
