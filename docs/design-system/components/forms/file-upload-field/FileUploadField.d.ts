/** @startingPoint section="Forms" subtitle="PDF résumé upload with hint + error (C-08)" viewport="700x160" */
export interface FileUploadFieldProps {
  id?: string;
  label?: string;
  hint?: string;
  error?: string;
  onChange?: (file: File | null) => void;
  disabled?: boolean;
}
export declare function FileUploadField(props: FileUploadFieldProps): JSX.Element;
