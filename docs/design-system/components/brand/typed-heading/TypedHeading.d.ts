/** @startingPoint section="Brand" subtitle="Types out on scroll-into-view, full text for screen readers" viewport="700x120" */
export interface TypedHeadingProps {
  text: string;
  as?: "h2" | "h3" | "p";
  /** Milliseconds per character. */
  speed?: number;
  className?: string;
}
export declare function TypedHeading(props: TypedHeadingProps): JSX.Element;
