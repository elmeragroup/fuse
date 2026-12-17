/**
 * Fuse's Button for Effect UI: the kit's `Button`, drawn from Fuse's button recipe.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: a view function that returns the `<button>` builder, so the consumer chains the
 *   label with `.children(...)`. React Fuse's Button is a component with children. It takes the
 *   consumer's whole `h`, where the kit's takes `{ button }`, because the pending spinner draws a
 *   `<span>` and an `<svg>`.
 * - Parts: `button`, with `data-size` and `data-skeleton-part`, as React Fuse writes them, and
 *   `button-pending-indicator` while pending. Composed on another part, such as `dialog.trigger`,
 *   the button keeps that part's slot, as React Fuse's `render={<Button />}` does.
 * - Wrap: `wrap` is React Fuse's `wrap` prop and writes the same `data-wrap`, so the label wraps
 *   in the same parts, where Effect has them. Effect Dialog has no footer part yet (#1556), so
 *   among the dialogs only AlertDialog's footer wraps a Button without it.
 * - Forms: `type` is `"button"` unless `props.type` says otherwise, as in React Fuse.
 * - Focus: `focusableWhenDisabled` keeps a disabled button in the tab order with `aria-disabled`.
 * - Pending: `pending` is React Fuse's `isPending`, drawn with the kit's own pending pattern, a
 *   disabled button with `focusableWhenDisabled`. The button keeps focus, sends no press, and
 *   writes `data-pending`, `aria-busy` and, while an indicator shows, `data-pending-indicator`.
 *   The spinner is the indicator's default, at the leading edge, as in React Fuse.
 *   `props.focusableWhenDisabled: false` takes a pending button out of the tab order, as React
 *   Fuse's `focusableWhenDisabled={false}` does. As the kit says, a form's `requestSubmit()`, its
 *   other submit buttons, and a press before the button mounts are not canceled, so the
 *   consumer's `update` ignores a submit while the action runs.
 * - No `isVisuallyDisabled`, `onIntent` or `predictionZoneSize`: the kit's Button has no
 *   counterpart, and no component of this package needs one yet.
 * - Composed with another part, a decided difference from React Fuse: a part stacked under the
 *   button, such as `dialog.trigger`, handles the click on its own layer, and the kit's parts read
 *   only the native `disabled` an element has when the part is applied. So a button disabled with
 *   `focusableWhenDisabled`, or pending, still opens a dialog from Space, Enter or a click, in the
 *   kit alone as here. Write the native `disabled` before the part, and this Button removes it again
 *   and keeps `aria-disabled`: `Button(h, { element: dialog.trigger(h.button.attr("disabled", "")),
 *   props: { disabled: true, focusableWhenDisabled: true } })`. React Fuse's trigger reads the
 *   disabled state itself.
 */
import type * as Html from "effect/ui/html/Html";
import { Button as KitButton } from "effect/ui/kit";
import type { ButtonElement } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import { buttonVariants } from "@elmeragroup/fuse-core/components/button/button-variants";

import { buttonStatus, drawButton, pendingIndicatorOf } from "./internal/button-surface";

type ButtonRecipe = NonNullable<Parameters<typeof buttonVariants>[0]>;

/** Fuse's button style: `default`, `secondary`, `outline`, `ghost`, `link` and the rest of the recipe's. */
export type ButtonVariant = NonNullable<ButtonRecipe["variant"]>;

/** Fuse's button size, `xs` to `lg`, and the square icon sizes. */
export type ButtonSize = NonNullable<ButtonRecipe["size"]>;

/**
 * Options for `Button`: the kit's options, Fuse's `variant`, `size` and `wrap`, and the pending
 * state.
 */
export type ButtonOptions<Msg, R> = NonNullable<Parameters<typeof KitButton<Msg, R>>[1]> & {
  /**
   * The style. The theme sets the `"outline"` border. The `"outline"` variant sets no fill at rest,
   * so the button shows the background under it unless a class fills it. On a tinted block, pass
   * `h.button.class("bg-card")` as `element` to fill the button with the card color and keep its
   * hover fill. On a block filled with `primary` or `secondary`, use `"ghost"` for the quiet
   * action. At rest, it inherits the block's text color. The `"outline"` border does not inherit
   * that color. `"link"` draws a line under the label's text at rest and keeps the button's
   * height and padding, for a link in a row of buttons. An icon gets no line. For a link inside a
   * sentence, use `Link`. `"default"` when left out.
   */
  readonly variant?: ButtonVariant | undefined;
  /** The size. `default` when left out. */
  readonly size?: ButtonSize | undefined;
  /**
   * Whether the label wraps onto more lines when it is wider than its container, as a translated or
   * user-supplied label can be. The button grows taller, with its one-line height as the minimum. It
   * writes `data-wrap`. Leave it off where the container takes its width from the button, such as a
   * content-sized wrapper or an `auto` grid track, or with a negative margin on the Button. There a
   * wrapping label shrinks to a letter per line. A square `icon*` size stays on one line. A Button
   * wraps without it as a direct child of AlertDialog's footer, Sheet's footer or `Item.Actions`,
   * and as Toast's and Alert's actions. The Button stays no wider than its container.
   * `whitespace-nowrap` keeps one line, and a label wider than the container runs past the Button's
   * edges. Use `truncate` to keep one line and clip it. A `min-h-*` class sets the minimum height,
   * and an unprefixed `h-*` or `size-*` class a fixed height with no minimum. A prefixed height
   * below the size's, such as `sm:h-8`, needs `min-h-0` under the same prefix, or a `size` no
   * taller than that height at either density.
   */
  readonly wrap?: boolean | undefined;
  /**
   * Whether an action is in flight. A pending button sends no press, dims, and writes
   * `data-pending` and `aria-busy`. It stays in the tab order, so a keyboard user is still on it
   * when the result arrives, unless `props.focusableWhenDisabled` is `false`. `aria-busy` announces
   * nothing, so say what is happening in the label, such as "Saving", or in a `role="status"`
   * element drawn before the action starts. A form's `requestSubmit()` and its other submit buttons
   * still submit, so the consumer's `update` ignores a submit while the action runs.
   */
  readonly pending?: boolean | undefined;
  /**
   * What a pending button shows in its leading icon place. When left out, a spinner shows there
   * and the button's leading and bare icons hide, while an icon marked `data-icon="inline-end"`
   * stays. Content given here replaces the spinner and does not spin. `null` or `false` shows
   * nothing and hides nothing, so the view draws its own pending state.
   */
  readonly pendingIndicator?: View.Input<Msg> | undefined;
};

/**
 * Fuse's Button drawn on the kit's button. It returns the kit call's own result, the `<button>`
 * builder.
 *
 * @template Msg - The message a press sends.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - The kit's options, `variant`, `size`, `wrap` and the pending state. All are
 *   optional, as the kit's are.
 * @returns The `<button>` builder.
 */
export const Button = <Msg, R = never>(
  h: Html.H<Msg>,
  options: ButtonOptions<Msg, R> = {}
): ButtonElement<Msg, R> => {
  const { variant, size, wrap, pending, pendingIndicator, element, props, ...kit } = options;
  const resolvedSize = size ?? "default";
  const status = buttonStatus({ ...props, pending, pendingIndicator });
  const indicator = pendingIndicatorOf(h, status);
  const base: ButtonElement<Msg, R> = element ?? h.button;
  return KitButton<Msg, R>(h, {
    ...kit,
    // A pending button is the kit's disabled button, focusable unless `focusableWhenDisabled` is
    // `false`. Otherwise the kit gets the consumer's props as they are.
    props:
      status._tag === "Pending"
        ? { ...props, disabled: true, focusableWhenDisabled: status.focusable }
        : props,
    element: drawButton(
      // The indicator comes after the consumer's children, and `order-first` draws it at the leading
      // edge, as React Fuse's does.
      indicator === null ? base : base.forward((node) => node.children(indicator)),
      {
        recipe: buttonVariants({ variant: variant ?? "default", size: resolvedSize }),
        size: resolvedSize,
        status,
        wrap,
      }
    ),
  });
};
