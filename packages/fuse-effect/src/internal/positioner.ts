import * as Function from "effect/Function";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import { elementMount } from "./element-mount";
import { guardLabelPress } from "./label-press-guard";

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

const GuardLabel = elementMount("Fuse.GuardLabel", (node) => guardLabelPress(node) ?? Function.constVoid);

/**
 * Fuse's box reset and label guard for the kit's positioner. The kit rounds its own coordinates
 * in viewport space, before the padding it uses for the gap to the trigger.
 *
 * - The browser's popover box is reset inline on a positioner that is the kit's manual popover,
 *   and its width is held to the browser's popover width.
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
      const placed = settings.labelGuard ? b.onMount(GuardLabel()) : b;
      return own === ""
        ? placed
        : placed.forward((node) => node.attr("style", underStyle(own, node.elementAttrs.style)));
    }),
    popoverBox: p.part((b) =>
      b.forward((node) => node.attr("style", underStyle(POPOVER_BOX_RESET, node.elementAttrs.style)))
    ),
  }),
});
