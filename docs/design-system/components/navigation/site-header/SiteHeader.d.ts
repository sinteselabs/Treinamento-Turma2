import type { ReactNode } from "react";
/** @startingPoint section="Navigation" subtitle="Floating glass-pill island nav, sticky header" viewport="700x120" */
export interface NavItem { label: string; href: string; }
export interface SiteHeaderProps {
  brandName?: string;
  navItems?: NavItem[];
  ctaLabel?: string;
  ctaHref?: string;
  logoDark?: string;
  logoLight?: string;
  className?: string;
}
export declare function SiteHeader(props: SiteHeaderProps): JSX.Element;
