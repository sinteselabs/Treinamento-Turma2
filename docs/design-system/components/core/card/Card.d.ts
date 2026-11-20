import type { ReactNode, HTMLAttributes } from "react";

/**
 * @startingPoint section="Core" subtitle="Surface with header, content and footer slots" viewport="700x220"
 */
export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  size?: "default" | "sm";
  className?: string;
  children?: ReactNode;
}
export declare function Card(props: CardProps): JSX.Element;
