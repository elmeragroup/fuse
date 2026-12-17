/**
 * Fuse's Switch for Effect UI: the kit's `Switch`, its track and thumb drawn from Fuse's switch
 * recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a view function over `root` (the track) and `thumb`. The kit's track is a native
 *   `<button role="switch">`, named by a `<label for>`; Base UI's is a `<span>` named through
 *   `aria-labelledby`. Both CSS paths reset the button, and the accessible name is the same.
 * - Parts: `switch` and `switch-thumb`, as React Fuse writes them, with `data-size` and
 *   `data-skeleton-part` on the track. The kit hides the thumb from the accessibility tree.
 * - Forms: the kit keeps the value in a hidden input inside the button, only while it submits one.
 *   `required` sets `aria-required` and adds a native checkbox beside the button in a
 *   `display: contents` span. An unchecked required switch blocks native form submission, as in
 *   React Fuse. A disabled switch, including one in a disabled `Field`, submits nothing and
 *   blocks nothing. To validate in `update`, use Fuse's `Form` or set `novalidate` on the form.
 * - Focus: Fuse's self focus ring on the track. The kit's button takes focus natively.
 * - Classes: a consumer class chained on the track, before or after the part, wins over a
 *   conflicting recipe class, as React Fuse's `className` does.
 */
import type * as Html from "effect/ui/html/Html";
import { Switch as KitSwitch } from "effect/ui/kit";
import type { SwitchParts } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import { switchVariants } from "@elmeragroup/fuse-core/components/switch/switch-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { styled } from "./internal/styled";

/**
 * The track and thumb size Fuse's Switch draws: at a 16px root font size, a 32px by 18.4px
 * track, or 24px by 14px at `sm`. Both grow with the root font size.
 */
export type SwitchSize = "default" | "sm";

/** Options for `Switch`: the kit's options, Fuse's `size`, and a `view` over the styled parts. */
export type SwitchOptions<Msg, A extends View.Content<Msg, unknown>> = Omit<
  Parameters<typeof KitSwitch<Msg, A>>[1],
  "view"
> & {
  /** The track and thumb size. `default` when left out. */
  readonly size?: SwitchSize | undefined;
  /** The switch's whole view, from the kit's parts with `root` and `thumb` drawn from Fuse's recipe. */
  readonly view: (parts: SwitchParts<Msg>) => A;
};

/**
 * Fuse's Switch drawn on the kit's switch. It returns the kit call's own result.
 *
 * @template Msg - The message the switch sends.
 * @template A - What `view` returns.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, `size` and the `view`.
 * @returns What `view` returns.
 */
export const Switch = <Msg, A extends View.Content<Msg, unknown>>(
  h: Html.H<Msg>,
  options: SwitchOptions<Msg, A>
): A => {
  const { size = "default", view, ...kit } = options;
  const slots = switchVariants({ size });
  return KitSwitch<Msg, A>(h, {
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
        thumb: (element) =>
          parts.thumb(styled(element.attrs({ "data-slot": "switch-thumb" }), slots.thumb())),
      }),
  });
};
