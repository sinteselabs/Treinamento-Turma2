/** @startingPoint section="Brand" subtitle="8 loop gestures, lucide-compatible geometry (D25)" viewport="700x160" */
export interface AnimatedIconProps {
  kind: "pin" | "contract" | "approval" | "eye" | "clock" | "loop" | "wallet" | "question";
  className?: string;
  "aria-hidden"?: boolean;
}
export declare function AnimatedIcon(props: AnimatedIconProps): JSX.Element | null;
