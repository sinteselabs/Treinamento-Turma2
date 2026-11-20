/** @startingPoint section="Brand" subtitle="Two-track looping stack of tech logos, pauses on hover" viewport="700x100" */
export interface TechLogo { name: string; viewBox: string; d: string; color: string; }
export interface TechMarqueeProps {
  /** Defaults to the site's own curated stack (8 logos). */
  logos?: TechLogo[];
  className?: string;
}
export declare function TechMarquee(props: TechMarqueeProps): JSX.Element;
