/** @startingPoint section="Brand" subtitle="Counts up on scroll-into-view, colour rises with it (D25)" viewport="700x140" */
export interface AnimatedNumberProps {
  value: number;
  /** Milliseconds. */
  duration?: number;
  /** Thousands separator (pt-BR). Turn off for years/codes. */
  thousands?: boolean;
  className?: string;
}
export declare function AnimatedNumber(props: AnimatedNumberProps): JSX.Element;
