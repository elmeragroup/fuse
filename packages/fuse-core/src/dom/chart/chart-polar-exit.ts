/**
 * A leaving polar item's ghost: a path in a layer neither renderer renders children into, which
 * tweens from what the item drew to its collapsed numbers on the update's clock, then leaves the DOM.
 */
import type { ChartMotion, MarkValues } from "../../components/chart/chart-motion";
import { sameItems } from "../../components/chart/layout/same-items";

/** Draws a ghost's numbers onto its path. */
export type GhostWriter = (path: SVGPathElement, values: MarkValues) => void;

/**
 * Collapses a leaving item into a ghost. A second update while it collapses starts from where it
 * shows, as every tween does.
 *
 * @param motion - The Root's loop.
 * @param layer - An empty `<g>` the mark renders, which its renderer never renders children into.
 * @param id - The ghost's loop id, unique for the leaving key.
 * @param from - What the item drew last.
 * @param to - Its collapsed numbers, such as zero width at its end angle.
 * @param write - Draws the numbers onto the ghost's path.
 * @param attributes - The ghost path's own attributes, such as its slot and fill.
 */
export function placeExit(
  motion: ChartMotion,
  layer: Element,
  id: string,
  from: MarkValues,
  to: MarkValues,
  write: GhostWriter,
  attributes: Readonly<Record<string, string>> = {}
): void {
  const path = layer.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "path");
  for (const [name, value] of Object.entries(attributes)) path.setAttribute(name, value);
  path.setAttribute("data-ghost", "");
  layer.append(path);
  const draw = (values: MarkValues): void => {
    write(path, values);
    // The last frame writes the target itself, so the ghost leaves once it reaches its collapse.
    if (sameItems(values, to)) {
      path.remove();
      // The loop may be walking its marks while it writes this frame, so it forgets the ghost after.
      queueMicrotask(() => {
        motion.forget(id);
      });
    }
  };
  motion.place(id, from, draw, { kind: "snap" });
  motion.place(id, to, draw, { kind: "move" });
}
