/**
 * Fuse's Toggle for Effect UI: the kit's `Toggle`, drawn from Fuse's toggle recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a view function that returns the `<button>` builder, so the consumer chains the
 *   label with `.children(...)`. The consumer's model owns `pressed`, and `onToggle` reports the
 *   value a press asks for. React Fuse's Toggle is a component built on Base UI's.
 * - Parts: `toggle`, with the `toggle` skeleton part, as React Fuse writes them. Composed on
 *   another part, such as a tooltip trigger, the toggle keeps that part's slot, as Fuse's Button
 *   for Effect UI does. The kit writes `aria-pressed`, `data-pressed` and `data-disabled`, the
 *   attributes the recipe's pressed face selects, as Base UI's does.
 * - Forms: `type` is `"button"`, as in React Fuse.
 * - Focus: Fuse's self focus ring on the button. A disabled toggle carries the native `disabled`
 *   and leaves the tab order, as React Fuse's does.
 * - Classes: a consumer class chained on the builder, before or after the call, wins over a
 *   conflicting recipe class, as React Fuse's `className` does.
 *
 * **Decided differences from React Fuse**
 *
 * - No `defaultPressed` and no `onPressedChange`: the consumer's model owns `pressed`, and
 *   `onToggle` stands for `onPressedChange`.
 * - No `value` prop. Base UI's Toggle takes one to join a ToggleGroup; here a group draws its own
 *   items with `ToggleGroup`'s `item` part.
 */
import { Toggle as KitToggle } from "effect/ui/kit";
import type { ToggleElement } from "effect/ui/kit";

import { toggleVariants } from "@elmeragroup/fuse-core/components/toggle/toggle-variants";

import { styled } from "./internal/styled";

type ToggleRecipe = NonNullable<Parameters<typeof toggleVariants>[0]>;

/** The resting look: `default` has no fill or border, and `outline` adds a border and a small shadow. */
export type ToggleVariant = NonNullable<ToggleRecipe["variant"]>;

/** The control size: `xs`, `sm`, `default` or `lg`, where `default` is the md control size. */
export type ToggleSize = NonNullable<ToggleRecipe["size"]>;

/** Options for `Toggle`: the kit's options, and Fuse's `variant` and `size`. */
export type ToggleOptions<Msg, R> = Parameters<typeof KitToggle<Msg, R>>[1] & {
  /** The resting look. `default` when left out. Pressed, either fills with the theme's `toggle-pressed` colors. */
  readonly variant?: ToggleVariant | undefined;
  /** The control size. `default` when left out. A toggle is never narrower than it is tall. */
  readonly size?: ToggleSize | undefined;
};

/**
 * Fuse's Toggle drawn on the kit's toggle. It returns the kit call's own result, the `<button>`
 * builder.
 *
 * @template Msg - The message a press sends.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, `variant` and `size`.
 * @returns The `<button>` builder.
 */
export const Toggle = <Msg, R = never>(
  h: { readonly button: ToggleElement<Msg> },
  options: ToggleOptions<Msg, R>
): ToggleElement<Msg, R> => {
  const { variant = "default", size = "default", element, ...kit } = options;
  const base: ToggleElement<Msg, R> = element ?? h.button;
  return KitToggle<Msg, R>(h, {
    ...kit,
    element: styled(
      base
        .attrs({ "data-skeleton-part": "toggle" })
        // A part the toggle is composed on keeps its own slot, as Fuse's Button does.
        .forward((node) =>
          node.elementAttrs["data-slot"] === undefined ? node.attr("data-slot", "toggle") : node
        ),
      toggleVariants({ variant, size })
    ),
  });
};
