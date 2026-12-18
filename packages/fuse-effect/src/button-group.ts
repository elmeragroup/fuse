/**
 * Fuse's ButtonGroup for Effect UI: a row or column of Buttons and other controls joined into one
 * control, drawn from Fuse's button group recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module. Each part is a view function, as the kit's `Separator` is: it takes
 *   the consumer's `h` and an optional `element`, and returns the builder, so the consumer chains
 *   classes, attributes and children on it. The group keeps no state.
 * - Parts: `button-group` with `role="group"` and `data-orientation`, `button-group-separator` and
 *   `button-group-text`, as React Fuse writes them. `ButtonGroupSeparator` is the kit's `Separator`,
 *   where React Fuse's is Base UI's.
 * - Segments: a child with a `data-slot`, such as a Fuse `Button` or `Input`, joins the group,
 *   which squares its inner corners and merges the borders it shares with its neighbors, as in
 *   React Fuse.
 * - Text: `ButtonGroupText` takes the consumer's builder of any tag as `element`, such as
 *   `h.label`, where React Fuse's takes `render`, so it needs no `h`.
 * - Focus: the group adds no keyboard behavior. Each segment keeps its own tab stop, as in React
 *   Fuse.
 */
import type * as Html from "effect/ui/html/Html";
import { Separator } from "effect/ui/kit";
import type { SeparatorElement } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import {
  buttonGroupSeparatorClass,
  buttonGroupTextClass,
} from "@elmeragroup/fuse-core/components/button-group/button-group-classes";
import { buttonGroupVariants } from "@elmeragroup/fuse-core/components/button-group/button-group-variants";
import { separatorClass } from "@elmeragroup/fuse-core/components/separator/separator-class";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { styled } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";

/** The axis a group's segments join along. */
export type ButtonGroupOrientation = "horizontal" | "vertical";

/**
 * The group: a `<div>` with `role="group"`. Name it with `aria-label` when its purpose is not
 * clear from its segments. A filled Button, `default` or `secondary`, shows no seam against its
 * neighbor, so put a `ButtonGroupSeparator` between filled Buttons.
 *
 * @template Msg - The message the group's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.div`, and `orientation`, `horizontal` when left out.
 * @returns The `<div>` builder.
 */
export const ButtonGroup = <Msg, R = never>(
  h: Html.H<Msg>,
  options: {
    readonly element?: TagBuilder<Msg, R, "div"> | undefined;
    readonly orientation?: ButtonGroupOrientation | undefined;
  } = {}
): TagBuilder<Msg, R, "div"> => {
  const orientation = options.orientation ?? "horizontal";
  const element: TagBuilder<Msg, R, "div"> = options.element ?? h.div;
  return styled(element.attrs({ role: "group" }), buttonGroupVariants({ orientation }), {
    "data-slot": "button-group",
    "data-orientation": orientation,
  });
};

/**
 * The hairline between two segments, the kit's `Separator` with Fuse's hairline. A horizontal group
 * needs a vertical hairline, the default, so set `orientation: "horizontal"` in a vertical group.
 *
 * @template Msg - The message the group's children send.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - `element`, the consumer's `h.div`, and the hairline's `orientation`.
 * @returns The kit separator's `<div>` builder.
 */
export const ButtonGroupSeparator = <Msg, R = never>(
  h: Html.H<Msg>,
  options: {
    readonly element?: SeparatorElement<Msg, R> | undefined;
    readonly orientation?: ButtonGroupOrientation | undefined;
  } = {}
): SeparatorElement<Msg, R> => {
  const element: SeparatorElement<Msg, R> = options.element ?? h.div;
  return Separator<Msg, R>(h, {
    element: styled(element, cn(separatorClass, buttonGroupSeparatorClass), {
      "data-slot": "button-group-separator",
    }),
    props: { orientation: options.orientation ?? "vertical" },
  });
};

/**
 * A static text segment, such as a unit or a prefix, that sits flush with the Buttons beside it.
 * In a horizontal group the text stays on one line, so keep it short, because beside a field a long
 * text takes the field's room. Put `whitespace-normal` in the builder's `class` to let it wrap.
 *
 * @template B - The consumer's builder.
 * @param options - `element`, the consumer's builder of any tag, such as `h.div` or `h.label`.
 * @returns The builder with the segment's slot and classes.
 */
export const ButtonGroupText = <B extends View.PartTarget<string>>(options: {
  readonly element: B;
}): ReturnType<B["attr"]> =>
  styled(options.element, buttonGroupTextClass, { "data-slot": "button-group-text" });
