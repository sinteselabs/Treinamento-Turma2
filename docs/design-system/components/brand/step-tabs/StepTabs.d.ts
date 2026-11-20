/**
 * @startingPoint section="Brand" subtitle="Capability-console tabs: animated conic-gradient border (C-04)" viewport="700x320"
 */
export interface StepTabItem { id: string; label: string; detail: string; deliverables?: string[]; }
export interface StepTabsProps {
  steps: StepTabItem[];
  value: string;
  onValueChange?: (id: string) => void;
  className?: string;
}
export declare function StepTabs(props: StepTabsProps): JSX.Element;
