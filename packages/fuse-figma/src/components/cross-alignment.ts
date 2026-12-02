/**
 * The alignment a box sets across a flex row, whichever declaration spells it: the longhand itself,
 * or the `place-*` shorthand that sets it too (CSS Box Alignment 3 §5.3, §6.3).
 */
import { normalizeCss, splitTopLevel } from "./css-values";
import type { LayerStyle } from "./layer-style";

/**
 * The value the box's own declaration gives an alignment longhand, through the declaration the
 * capture records winning it, as `place-items-center` wins `align-items` and gives it `center`. A
 * shorthand gives its first word, so `safe center` reads as `safe`, which no caller takes for a
 * start. A longhand the box's style holds that no recorded declaration wins counts as itself, and a
 * declaration whose value does not resolve reads as the empty string, which is set but no keyword.
 *
 * @param style - The box's style.
 * @param longhand - The longhand.
 * @returns The longhand's value, normalized, or undefined where the box sets it in neither spelling.
 */
export function crossAlignment(
  style: LayerStyle,
  longhand: "align-content" | "align-items" | "align-self"
): string | undefined {
  const property = style.winnerOf(longhand) ?? (style.has(longhand) ? longhand : undefined);
  if (property === undefined) {
    return undefined;
  }
  const normalized = normalizeCss(style.resolved(property) ?? "");
  return property === longhand ? normalized : (splitTopLevel(normalized, " ")[0] ?? "");
}
