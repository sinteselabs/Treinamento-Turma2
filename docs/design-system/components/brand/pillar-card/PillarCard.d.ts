/**
 * @startingPoint section="Brand" subtitle="Variable-weight pillar card (C-01), featured spans 2x2" viewport="700x420"
 */
export interface PillarCta { label: string; href: string; }
export interface PillarCardProps {
  title: string;
  callout: string;
  support?: string;
  /** Extra emphasis line, only the featured pillar uses this. */
  closing?: string;
  items?: string[];
  cta?: PillarCta;
  /** The brand's one authorized reuse (besides list bullets) of the connected-nodes logo motif is the bullet dot here. */
  featured?: boolean;
  className?: string;
}
export declare function PillarCard(props: PillarCardProps): JSX.Element;
