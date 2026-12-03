/**
 * How a flex item's alignment across its line places it, whichever declaration spells it: the
 * longhand itself, or the `place-*` shorthand that sets it too (CSS Box Alignment 3 §5.3, §6.3), as
 * `longhandValue` in `winning-longhand.ts` reads it.
 */
import { normalizeCss } from "./css-values";
import type { LayerStyle } from "./layer-style";
import { longhandValue } from "./winning-longhand";

/** The values that stretch a flex item across its line (CSS Box Alignment 3 §6.1, §6.2.4). */
const STRETCHING: ReadonlySet<string> = new Set(["normal", "stretch"]);

/**
 * How a flex item's own `align-self` places it: it `defers` to its container's `align-items` where it
 * sets none or sets `auto`, it `stretches` at `stretch` or at `normal`, which behaves as `stretch` on a
 * flex item (CSS Box Alignment 3 §6.2.4), and it is `placed` at any other value.
 *
 * @param item - The item's style.
 * @returns How the item's `align-self` places it.
 */
export function selfAlignment(item: LayerStyle): "defers" | "stretches" | "placed" {
  const self = longhandValue(item, "align-self") ?? "auto";
  if (self === "auto") {
    return "defers";
  }
  return STRETCHING.has(self) ? "stretches" : "placed";
}

/**
 * Whether a flex container's `align-items` stretches the items that defer to it: unset, whose initial
 * `normal` stretches them, or set to `normal` or `stretch` (CSS Box Alignment 3 §6.1).
 *
 * @param container - The container's style.
 * @returns True for such a container.
 */
export function stretchesItems(container: LayerStyle): boolean {
  const items = longhandValue(container, "align-items");
  return items === undefined || STRETCHING.has(items);
}

/**
 * Whether a flex item sets an `auto` margin across its container's direction, which places it in
 * place of its alignment, so no `stretch` sizes it (CSS Flexbox 1 §8.1, §9.4 step 11).
 *
 * @param item - The item's style.
 * @param direction - The container's direction: a row's items move down it, a column's across it.
 * @returns True for such an item.
 */
export function movedAcross(item: LayerStyle, direction: "HORIZONTAL" | "VERTICAL"): boolean {
  const margins =
    direction === "HORIZONTAL" ? ["margin-top", "margin-bottom"] : ["margin-left", "margin-right"];
  return margins.some((margin) => normalizeCss(item.resolved(margin) ?? "") === "auto");
}
