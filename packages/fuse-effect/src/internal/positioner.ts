import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";

import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

import { Coordinates, snapCoordinates } from "./device-pixel-snap";
import { guardLabelPress } from "./label-press-guard";

export type { Coordinates };

/**
 * The box the browser gives a popover: a border, padding, a canvas background and
 * `overflow: auto`, which would clip an arrow. It is reset inline, as the kit resets its popover
 * portals, so the reset holds under React Fuse's stylesheet too, which has no `overflow-visible`.
 */
const POPOVER_BOX_RESET = "overflow:visible;background:transparent;border:0;padding:0";

/**
 * The browser's own width for a popover, set inline on a positioner that is one. The positioner
 * stays where it is drawn, so a rule of its parent's that sizes each child, such as the Field root's
 * full-width children, would stretch it to the viewport, and the kit would then shift the wide box
 * to the viewport's edge, away from its anchor. A family's `style` and the consumer's inline style
 * still come after it.
 */
const POPOVER_WIDTH = "width:fit-content";

/**
 * How one overlay family draws its positioner. Each family states every setting.
 */
export type PositionerSettings = {
  /**
   * Whether the positioner is itself the kit's manual popover, as a tooltip's, a menu's and a
   * select's are, so its browser box is reset inline. A positioner inside the kit's portal, as a
   * popover's and a navigation menu's are, has no popover box to reset.
   */
  readonly popoverBox: boolean;
  /** How the positioner's coordinates are kept, see `Coordinates`. */
  readonly coordinates: Coordinates;
  /**
   * Whether a press inside the popup is kept from activating a `<label>` the overlay is drawn in.
   * The guard listens only while the positioner sits in a label.
   */
  readonly labelGuard: boolean;
  /** Inline declarations the family adds after the reset, such as Select's pinned margins. */
  readonly style?: string | undefined;
};

/** Writes `own` before the consumer's inline style, so a declaration of the consumer's wins. */
const underStyle = (own: string, consumer: string | undefined): string =>
  consumer === undefined || consumer.trim() === "" ? own : `${own};${consumer}`;

// A part's decoration builder has no element type, so the mount takes any node and acts only on an
// HTML element, which a positioner always is in a browser host.
const PlacePositioner = Mount.make(
  "Fuse.Positioner",
  { args: { coordinates: Coordinates, labelGuard: Schema.Boolean } },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (node: unknown, args, changes) => {
    if (!isHTMLElement(node)) return Effect.succeed(Component.noop);
    let current = args.coordinates;
    return Effect.acquireRelease(
      Effect.sync(() => ({
        snapped: snapCoordinates(node, () => current),
        unguard: args.labelGuard ? guardLabelPress(node) : undefined,
      })),
      ({ snapped, unguard }) =>
        Effect.sync(() => {
          snapped.stop();
          unguard?.();
        })
    ).pipe(
      // A popup that stops covering its trigger takes the coordinates the kit last wrote, rounded.
      Effect.tap(({ snapped }) =>
        Effect.forkScoped(
          Stream.runForEach(changes, (next) =>
            Effect.sync(() => {
              current = next.coordinates;
              snapped.snap();
            })
          )
        )
      ),
      Effect.as(Component.noop)
    );
  }
);

/**
 * Fuse's one adapter for an overlay's positioner, as a headless part, as the kit draws its own
 * behavior. Every overlay wrapper decorates the kit's `positioner` part with `root` and its family's
 * settings, so a consumer who composes the kit-named parts gets what the wrapper's own composition
 * gets:
 *
 * - The browser's popover box is reset inline on a positioner that is the kit's manual popover,
 *   and its width is held to the browser's popover width.
 * - The popup's painted place is rounded to the device pixel each time the kit places it, padding
 *   included, as Floating UI rounds Base UI's positioners, unless the family keeps the kit's exact
 *   coordinates.
 * - A press inside the popup of an overlay drawn in a `<label>` does not activate the label. The
 *   overlay stays where it is drawn, so it is the label's descendant even in the top layer, and a
 *   press on its text would press the label's control and take focus out of the popup. The guard
 *   cancels a click that no link, button or field inside takes, and the click of a press that
 *   crosses the positioner's edge, which lands on an ancestor outside it.
 *
 * Its mount sits in a layer of its own, so the kit's `onMount` on the same builder keeps its slot.
 * `popoverBox` resets the browser's popover box alone, for a family's other manual popover, such as
 * a menu's or a select's backdrop.
 */
export const Positioner = Html.component({
  name: "FusePositioner",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  parts: (p) => ({
    root: p.part((b, settings: PositionerSettings) => {
      const own = [settings.popoverBox ? `${POPOVER_BOX_RESET};${POPOVER_WIDTH}` : undefined, settings.style]
        .filter((declarations) => declarations !== undefined)
        .join(";");
      const placed = b.onMount(
        PlacePositioner({ coordinates: settings.coordinates, labelGuard: settings.labelGuard })
      );
      return own === ""
        ? placed
        : placed.forward((node) => node.attr("style", underStyle(own, node.elementAttrs.style)));
    }),
    popoverBox: p.part((b) =>
      b.forward((node) => node.attr("style", underStyle(POPOVER_BOX_RESET, node.elementAttrs.style)))
    ),
  }),
});
