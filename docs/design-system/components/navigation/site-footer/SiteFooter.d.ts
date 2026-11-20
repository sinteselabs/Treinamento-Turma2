/** @startingPoint section="Navigation" subtitle="Three-column footer: brand, site links, contact" viewport="700x220" */
export interface FooterLink { label: string; href: string; }
export interface FooterSection { title: string; links: FooterLink[]; }
export interface SiteFooterProps {
  brandName?: string;
  tagline?: string;
  sections?: FooterSection[];
  email?: string;
  className?: string;
}
export declare function SiteFooter(props: SiteFooterProps): JSX.Element;
