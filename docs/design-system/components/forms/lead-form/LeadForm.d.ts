/** @startingPoint section="Forms" subtitle="One generic engine for both lead forms (C-06)" viewport="700x420" */
export interface LeadFormField {
  name: string;
  label: string;
  type?: "text" | "email" | "tel" | "url" | "textarea" | "select";
  options?: { value: string; label: string }[];
  optional?: boolean;
  wide?: boolean;
}
export interface LeadFormProps {
  fields: LeadFormField[];
  consentLabel?: string;
  submitLabel?: string;
  values?: Record<string, string>;
  onChange?: (name: string, value: string) => void;
  consent?: boolean;
  onConsentChange?: (value: boolean) => void;
  onSubmit?: () => void;
  errors?: Record<string, string>;
  submitting?: boolean;
  /** The commercially-prioritized panel gets the glowing primary button. */
  featured?: boolean;
}
export declare function LeadForm(props: LeadFormProps): JSX.Element;
