/**
 * A polar entrance's pace as the figure's style sets it, `--chart-intro` and `--chart-stagger`, so a
 * consumer's override changes the entrance, read once per commit for every mark the commit places.
 */
import { cssTime, DEFAULT_PACE } from "../../components/chart/layout/polar-motion";
import type { IntroPace } from "../../components/chart/layout/polar-motion";

/** A commit a Root's marks place in, by identity, such as the first render or a data update. */
export type PolarCommit = { readonly kind: string };

/** Each commit's pace, read once from the figure for every mark the commit places. */
const paces = new WeakMap<PolarCommit, IntroPace>();

/**
 * The entrance's pace as the figure's style sets it. A commit reads it once, from the first element
 * that reaches it, and an entrance placed with no element yet takes the stylesheet's pace unread.
 *
 * @param figure - The Root's figure, or any element inside it, whose custom properties it inherits.
 * @param commit - The commit, which keys the reading.
 * @returns The pace.
 */
export function introPace(figure: Element | null, commit: PolarCommit): IntroPace {
  const known = paces.get(commit);
  if (known !== undefined) return known;
  if (figure === null) return DEFAULT_PACE;
  const style = getComputedStyle(figure);
  const pace = {
    intro: cssTime(style.getPropertyValue("--chart-intro")) ?? DEFAULT_PACE.intro,
    stagger: cssTime(style.getPropertyValue("--chart-stagger")) ?? DEFAULT_PACE.stagger,
  };
  paces.set(commit, pace);
  return pace;
}
