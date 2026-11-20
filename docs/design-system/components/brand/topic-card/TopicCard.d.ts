import type { ComponentType } from "react";
/** @startingPoint section="Brand" subtitle="Icon + title + one line of support (C-03)" viewport="700x220" */
export interface TopicCardProps {
  icon?: ComponentType<{ className?: string; "aria-hidden"?: boolean; style?: object }>;
  title: string;
  description: string;
  className?: string;
}
export declare function TopicCard(props: TopicCardProps): JSX.Element;
