/**
 * Fuse's Button for Effect UI: the kit's `Button`, drawn from Fuse's button recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a view function that returns the `<button>` builder, so the consumer chains the
 *   label with `.children(...)`. React Fuse's Button is a component with children.
 * - Parts: `button`, with `data-size` and `data-skeleton-part`, as React Fuse writes them. Composed
 *   on another part, such as `dialog.trigger`, the button keeps that part's slot, as React Fuse's
 *   `render={<Button />}` does.
 * - Forms: `type` is `"button"` unless `props.type` says otherwise, as in React Fuse.
 * - Focus: `focusableWhenDisabled` keeps a disabled button in the tab order with `aria-disabled`.
 *   React Fuse's `pending` state and its indicator are not here yet.
 * - Composed with another part, a decided difference from React Fuse: a part stacked under the
 *   button, such as `dialog.trigger`, handles the click on its own layer, and the kit's parts read
 *   only the native `disabled` an element has when the part is applied. So a button disabled with
 *   `focusableWhenDisabled` still opens a dialog from Space, Enter or a click, in the kit alone as
 *   here. Write the native `disabled` before the part, and this Button removes it again and keeps
 *   `aria-disabled`: `Button(h, { element: dialog.trigger(h.button.attr("disabled", "")), props:
 *   { disabled: true, focusableWhenDisabled: true } })`. React Fuse's trigger reads the disabled
 *   state itself.
 */
import { Button as KitButton } from "effect/ui/kit";
import type { ButtonElement } from "effect/ui/kit";

import { buttonVariants } from "@elmeragroup/fuse-core/components/button/button-variants";

import { styled } from "./internal/styled";

type ButtonRecipe = NonNullable<Parameters<typeof buttonVariants>[0]>;

/** Fuse's button style: `default`, `secondary`, `outline`, `ghost`, `link` and the rest of the recipe's. */
export type ButtonVariant = NonNullable<ButtonRecipe["variant"]>;

/** Fuse's button size, `xs` to `lg`, and the square icon sizes. */
export type ButtonSize = NonNullable<ButtonRecipe["size"]>;

/** Options for `Button`: the kit's options, and Fuse's `variant` and `size`. */
export type ButtonOptions<Msg, R> = NonNullable<Parameters<typeof KitButton<Msg, R>>[1]> & {
  /** The style. `default` when left out. */
  readonly variant?: ButtonVariant | undefined;
  /** The size. `default` when left out. */
  readonly size?: ButtonSize | undefined;
};

/**
 * Fuse's Button drawn on the kit's button. It returns the kit call's own result, the `<button>`
 * builder.
 *
 * @template Msg - The message a press sends.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, `variant` and `size`. All are optional, as the kit's are.
 * @returns The `<button>` builder.
 */
export const Button = <Msg, R = never>(
  h: { readonly button: ButtonElement<Msg> },
  options: ButtonOptions<Msg, R> = {}
): ButtonElement<Msg, R> => {
  const { variant = "default", size = "default", element, ...kit } = options;
  const base: ButtonElement<Msg, R> = element ?? h.button;
  return KitButton<Msg, R>(h, {
    ...kit,
    element: styled(
      base
        .attrs({ "data-size": size, "data-skeleton-part": "button" })
        // A part the button is composed on keeps its own slot, as `dialog-trigger` does under React
        // Fuse's `render={<Button />}`.
        .forward((node) =>
          node.elementAttrs["data-slot"] === undefined ? node.attr("data-slot", "button") : node
        ),
      buttonVariants({ variant, size })
    ),
  });
};
