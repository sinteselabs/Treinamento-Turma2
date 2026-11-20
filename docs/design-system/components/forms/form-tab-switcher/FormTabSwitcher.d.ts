/** @startingPoint section="Forms" subtitle="Mobile pill switcher between two form panels (C-05)" viewport="700x100" */
export interface FormTabOption { value: string; label: string; }
export interface FormTabSwitcherProps {
  options: FormTabOption[];
  value: string;
  onChange?: (value: string) => void;
  className?: string;
}
export declare function FormTabSwitcher(props: FormTabSwitcherProps): JSX.Element;
