import type { ReactNode } from "react";
/** @startingPoint section="Navigation" subtitle="Horizontal or vertical tab set" viewport="700x220" */
export interface TabsProps { defaultValue: string; orientation?: "horizontal" | "vertical"; className?: string; children?: ReactNode; }
export declare function Tabs(props: TabsProps): JSX.Element;
export declare function TabsList(props: { className?: string; children?: ReactNode }): JSX.Element;
export declare function TabsTrigger(props: { value: string; className?: string; children?: ReactNode }): JSX.Element;
export declare function TabsContent(props: { value: string; className?: string; children?: ReactNode }): JSX.Element;
