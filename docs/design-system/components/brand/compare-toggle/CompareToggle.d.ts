/** @startingPoint section="Brand" subtitle="✕/✓ symptom-to-step pair, the only place semantic red/green appear (C-02)" viewport="700x200" */
export interface CompareSide { title: string; support: string; }
export interface CompareToggleProps {
  negative: CompareSide;
  positive: CompareSide;
  className?: string;
}
export declare function CompareToggle(props: CompareToggleProps): JSX.Element;
