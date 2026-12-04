import * as Schema from "effect/Schema";

/** The inline coordinates the kit's `Positioning` writes on a positioner, with the padding before each. */
const COORDINATES = [
  { name: "left", padding: "padding-left" },
  { name: "top", padding: "padding-top" },
] as const;

/**
 * How a positioner's coordinates are kept: `device-pixel` rounds the popup's painted place to the
 * device pixel, as Floating UI places Base UI's anchored popups, and `exact` leaves the coordinates
 * as written, as Base UI's Select writes them while its popup covers the trigger.
 */
export const Coordinates = Schema.Literals(["device-pixel", "exact"]);

/** How a positioner's coordinates are kept. */
export type Coordinates = typeof Coordinates.Type;

/** A length in px from an inline style, 0 for none. */
const pixels = (value: string) => (value.endsWith("px") ? Number.parseFloat(value) : 0);

/**
 * Rounds the place `node`'s popup is painted at to the device pixel each time its style changes,
 * while `coordinates()` is `device-pixel`, as Floating UI's `roundByDPR` does for Base UI's
 * positioners. The kit writes `sideOffset` as padding on the positioner's side facing the trigger,
 * so the popup is painted at `left` plus the left padding and `top` plus the top padding. Those sums
 * are rounded, and the padding taken back off, so a fractional `sideOffset` lands on the device
 * pixel too. It remembers each value as the style serializes its own write, with the padding it was
 * rounded against, and skips a value it wrote, so its write does not call it again, even at a ratio
 * such as 1.5 where the rounded value has no exact decimal form.
 *
 * @param node - The positioner the kit's `Positioning` places.
 * @param coordinates - Reads how the coordinates are kept now.
 * @returns `snap`, which rounds them at once, and `stop`, which stops watching the style.
 */
export const snapCoordinates = (node: HTMLElement, coordinates: () => Coordinates) => {
  const view = node.ownerDocument.defaultView ?? window;
  const written = new Map<string, string>();
  const snap = () => {
    if (coordinates() === "exact") return;
    const ratio = view.devicePixelRatio || 1;
    for (const { name, padding } of COORDINATES) {
      const value = node.style.getPropertyValue(name);
      const before = pixels(node.style.getPropertyValue(padding));
      if (!value.endsWith("px") || `${value} ${before}` === written.get(name)) continue;
      const painted = Math.round((Number.parseFloat(value) + before) * ratio) / ratio;
      node.style.setProperty(name, `${painted - before}px`);
      written.set(name, `${node.style.getPropertyValue(name)} ${before}`);
    }
  };
  const observer = new view.MutationObserver(snap);
  observer.observe(node, { attributes: true, attributeFilter: ["style"] });
  snap();
  return { snap, stop: () => observer.disconnect() };
};
