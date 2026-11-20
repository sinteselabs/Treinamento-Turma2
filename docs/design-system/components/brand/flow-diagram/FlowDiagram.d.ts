/**
 * @startingPoint section="Brand" subtitle="3-node connected-curve diagram (C-10) — the logo motif's other authorized use" viewport="700x260"
 */
export interface FlowStep { title: string; synthesis: string; }
export interface FlowDiagramProps {
  /** Exactly 3 steps in production; the curve math assumes 3 evenly-spaced nodes. */
  steps: FlowStep[];
  className?: string;
}
export declare function FlowDiagram(props: FlowDiagramProps): JSX.Element;
