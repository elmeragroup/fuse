// @effect-diagnostics experimentalApiUsage:off -- @effect/ui and @effect/ui-kit mark every export experimental, and this spike exists to try them
import { Switch } from "@effect/ui-kit";
import type { SwitchParts } from "@effect/ui-kit/Switch";
import type { Html } from "@effect/ui/html";
import type * as View from "@effect/ui/View";

import { cn, switchVariants } from "@elmeragroup/fuse/recipe-catalog";

import { styled } from "./styled";

/** The track and thumb size Fuse's Switch draws: a 32px by 18.4px track, or 24px by 14px at `sm`. */
export type FuseSwitchSize = "default" | "sm";

/**
 * Fuse's Switch drawn on the kit's switch. It returns the kit call's own result.
 *
 * The kit's `required` prop sets `aria-required` and `data-required` only. An unchecked required
 * switch leaves its form valid and lets it submit, where React Fuse's blocks the submit, so the
 * application checks it before it accepts the form.
 *
 * @template Msg - The message the switch sends.
 * @template A - What `view` returns.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, Fuse's `size`, and a `view` over the kit's parts, whose
 *   `root` (the track) and `thumb` take Fuse's switch recipe.
 * @returns What `view` returns.
 */
export const FuseSwitch = <Msg, A extends View.Content<Msg, unknown>>(
  h: Html.H<Msg>,
  options: Omit<Parameters<typeof Switch<Msg, A>>[1], "view"> & {
    readonly size?: FuseSwitchSize | undefined;
    /** The switch's whole view, from the kit's parts with `root` and `thumb` drawn from Fuse's switch recipe. */
    readonly view: (parts: SwitchParts<Msg>) => A;
  }
): A => {
  const { size = "default", view, ...kit } = options;
  const slots = switchVariants({ size });
  return Switch<Msg, A>(h, {
    ...kit,
    view: (parts) =>
      view({
        ...parts,
        root: (element) =>
          parts.root(
            styled(
              element.attrs({ "data-slot": "switch", "data-size": size, "data-skeleton-part": "switch" }),
              cn(slots.root(), slots.control())
            )
          ),
        thumb: (element) => parts.thumb(styled(element.attr("data-slot", "switch-thumb"), slots.thumb())),
      }),
  });
};
