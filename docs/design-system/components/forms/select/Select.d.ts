/** @startingPoint section="Forms" subtitle="Dropdown select, keyboard-dismissible" viewport="700x160" */
export interface SelectOption { value: string; label: string; }
export interface SelectProps {
  value?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  options: SelectOption[];
  className?: string;
  disabled?: boolean;
}
export declare function Select(props: SelectProps): JSX.Element;
