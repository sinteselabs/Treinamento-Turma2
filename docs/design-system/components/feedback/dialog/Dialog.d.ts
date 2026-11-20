import type { ReactNode } from "react";
/** @startingPoint section="Feedback" subtitle="Modal, closes on backdrop/Esc" viewport="700x260" */
export interface DialogProps { open: boolean; onClose?: () => void; children?: ReactNode; }
export declare function Dialog(props: DialogProps): JSX.Element | null;
export declare function DialogHeader(props: { children?: ReactNode }): JSX.Element;
export declare function DialogTitle(props: { children?: ReactNode }): JSX.Element;
export declare function DialogDescription(props: { children?: ReactNode }): JSX.Element;
export declare function DialogFooter(props: { children?: ReactNode }): JSX.Element;
