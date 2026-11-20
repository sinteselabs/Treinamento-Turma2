import type { ReactNode } from "react";
/** @startingPoint section="Brand" subtitle="Opening curtain, reused by both the landing and comunidade pages" viewport="700x360" */
export interface HeroCta { label: string; href: string; variant: "primario" | "secundario" | "terciario"; }
export interface HeroShellProps {
  eyebrow: string;
  title: string[];
  subtitle: string;
  ctas?: HeroCta[];
  pills?: string[];
  /** Decorative absolutely-positioned background slot — usually `<ParticleField />`. */
  background?: ReactNode;
}
export declare function HeroShell(props: HeroShellProps): JSX.Element;
