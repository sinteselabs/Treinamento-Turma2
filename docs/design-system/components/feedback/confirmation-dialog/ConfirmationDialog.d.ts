/** @startingPoint section="Feedback" subtitle="Success pop-up after any form submit (C-09)" viewport="700x260" */
export interface ConfirmationDialogProps {
  open: boolean;
  onClose?: () => void;
  variant?: "lead" | "candidatura";
}
export declare function ConfirmationDialog(props: ConfirmationDialogProps): JSX.Element;
