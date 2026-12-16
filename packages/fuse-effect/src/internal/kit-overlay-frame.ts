/**
 * How Fuse places the kit's `Menu` and `Popover`: the positioner rounded to the device pixel and
 * guarded in a label, a menu's popup holding a still pointer's highlight back, and nothing drawn
 * inside a SkeletonReveal's ghost. DropdownMenu, Popover and DataTableFilter's overlays draw their
 * parts through these frames, so a fix to the placement reaches all of them.
 */
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type { Menu as KitMenu, Popover as KitPopover } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import { failureBoundary } from "./failure-boundary";
import type { FailureBoundary } from "./failure-boundary";
import { excludedLayer, excludedPortal } from "./overlay-exclusion";
import { Positioner } from "./positioner";
import type { PositionerSettings } from "./positioner";
import { StillPointerGuard } from "./still-pointer-guard";
import { styled } from "./styled";

type KitMenuParts = Component.Headless.Parts<typeof KitMenu>;

type KitPopoverParts = Component.Headless.Parts<typeof KitPopover>;

/** How a menu's positioner is drawn: the kit's manual popover, rounded, and guarded in a label. */
const MENU_POSITIONER: PositionerSettings = {
  popoverBox: true,
  labelGuard: true,
};

/** How a popover's positioner is drawn: inside the kit's portal, rounded, and guarded in a label. */
const POPOVER_POSITIONER: PositionerSettings = {
  popoverBox: false,
  labelGuard: true,
};

/** A menu's placed parts. */
export type MenuFrame = {
  /** The positioner, styled with the frame's class, or a hidden layer inside an excluded scope. */
  readonly positioner: KitMenuParts["positioner"];
  /**
   * The backdrop, a manual popover too, with only the box reset, since React Fuse draws none, or a
   * hidden layer inside an excluded scope.
   */
  readonly backdrop: KitMenuParts["backdrop"];
  /** Adds the still-pointer guard to the popup's builder, which then goes to `menu.popup`. */
  readonly guard: Component.Headless.Parts<typeof StillPointerGuard>["root"];
};

/**
 * Draws a kit menu's view through Fuse's placement. The positioner and the guard take the kit
 * call's `fallback` and `onFailure`. If the view throws, the innermost layer shows the consumer's
 * `fallback` and calls its `onFailure`.
 *
 * @template Msg - The message the menu's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The view helper.
 * @param options - The kit call's `fallback` and `onFailure` from `failureBoundary`, the kit menu's
 *   parts, whether an overlay exclusion scope holds the menu, the positioner's class, and the view
 *   over the frame.
 * @returns The view.
 */
export const menuFrame = <Msg, RV, RF>(
  h: Html.H<Msg>,
  options: FailureBoundary<Msg, RF> & {
    readonly menu: KitMenuParts;
    readonly excluded: boolean;
    readonly positionerClass: string;
    readonly view: (frame: MenuFrame) => View.Content<Msg, RV>;
  }
) => {
  const { menu, excluded } = options;
  const boundary = failureBoundary(options);
  return Positioner(h, {
    ...boundary,
    view: (adapter) =>
      StillPointerGuard(h, {
        ...boundary,
        view: (still) =>
          options.view({
            positioner: excluded
              ? excludedLayer
              : (element) =>
                  menu.positioner(styled(adapter.root(element, MENU_POSITIONER), options.positionerClass)),
            backdrop: excluded ? excludedLayer : (element) => menu.backdrop(adapter.popoverBox(element)),
            guard: still.root,
          }),
      }),
  });
};

/** A popover's placed parts. */
export type PopoverFrame = {
  /** The positioner, styled with the frame's class. */
  readonly positioner: KitPopoverParts["positioner"];
  /** The kit's portal, or one that draws nothing inside an excluded scope. */
  readonly portal: KitPopoverParts["portal"];
};

/**
 * Draws a kit popover's view through Fuse's placement. The positioner takes the kit call's
 * `fallback` and `onFailure`. If the view throws, the positioner shows the consumer's `fallback`
 * and calls its `onFailure`.
 *
 * @template Msg - The message the popover's view sends.
 * @template RV - What the view requires.
 * @template RF - What the fallback requires.
 * @param h - The view helper.
 * @param options - The kit call's `fallback` and `onFailure` from `failureBoundary`, the kit
 *   popover's parts, whether an overlay exclusion scope holds the popover, the positioner's class,
 *   and the view over the frame.
 * @returns The view.
 */
export const popoverFrame = <Msg, RV, RF>(
  h: Html.H<Msg>,
  options: FailureBoundary<Msg, RF> & {
    readonly popover: KitPopoverParts;
    readonly excluded: boolean;
    readonly positionerClass: string;
    readonly view: (frame: PopoverFrame) => View.Content<Msg, RV>;
  }
) => {
  const { popover } = options;
  return Positioner(h, {
    ...failureBoundary(options),
    view: (adapter) =>
      options.view({
        positioner: (element) =>
          popover.positioner(styled(adapter.root(element, POPOVER_POSITIONER), options.positionerClass)),
        portal: options.excluded ? excludedPortal : popover.portal,
      }),
  });
};
