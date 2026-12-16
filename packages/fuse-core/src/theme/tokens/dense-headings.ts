import type { HeadingLevel } from "../../components/heading/heading-class";

/**
 * Default dense heading type at a 16px root. `fuse.css` declares the lengths in rem.
 * Comfortable headings fall through to the theme on the heading itself, where a nested
 * identity can change the weight. The theme roles stay intact for other uses such as charts.
 */
export const DENSE_HEADINGS = [
  { level: 1, size: 24, leading: 32, weight: 500 },
  { level: 2, size: 20, leading: 28, weight: 500 },
  { level: 3, size: 18, leading: 24, weight: 500 },
  { level: 4, size: 16, leading: 24, weight: 500 },
  { level: 5, size: 14, leading: 20, weight: 500 },
  { level: 6, size: 14, leading: 20, weight: 500 },
] as const satisfies readonly {
  readonly level: HeadingLevel;
  readonly size: number;
  readonly leading: number;
  readonly weight: number;
}[];
