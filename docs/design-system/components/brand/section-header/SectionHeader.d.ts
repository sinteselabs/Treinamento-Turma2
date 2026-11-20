/** @startingPoint section="Brand" subtitle="Eyebrow + typed title + description, common to every section" viewport="700x220" */
export interface SectionHeaderProps {
  eyebrow: string;
  title: string;
  description?: string;
  className?: string;
}
export declare function SectionHeader(props: SectionHeaderProps): JSX.Element;
