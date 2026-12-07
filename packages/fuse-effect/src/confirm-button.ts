/**
 * Fuse's ConfirmButton for Effect UI: a Button that arms on the first press and confirms on the
 * second.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built on Fuse's `Button` for Effect UI, as React Fuse builds it on its
 *   Button. The consumer's model owns `armed`. A press sends `onArm` while disarmed and `onConfirm`
 *   while armed, and Escape and focus leaving the button send `onDisarm` while armed. Each sends one
 *   message, so the consumer's `update` sets `armed` for `onArm` and clears it for `onConfirm` and
 *   `onDisarm`. It returns the `Button` call's own result, the `<button>` builder.
 * - Parts: `button`, with `data-armed="true"` while armed, and the confirm recipe's armed fill for
 *   the `destructive` and `success` variants, as in React Fuse. No overlay: the confirmation is the
 *   button's own second state.
 * - Label: `children` is the label at rest and `armedChildren` the label while armed. Each run of
 *   text in them is drawn in a `<span>`, keyed by the state, so arming replaces the span. Page
 *   translation replaces a bare text node with its own nodes, and an update to the old text node
 *   would leave the old label showing. An element in a label stays as given, so give the rest and
 *   armed labels' elements different keys. Chain no `.children(...)` on the result: it would add
 *   to the label.
 * - Names: while armed, `aria-label` is `armedAriaLabel`, else a text `armedChildren`, else the
 *   button's own `aria-label`, and a polite live region in the button announces it, as in React
 *   Fuse.
 * - Escape: while armed the button cancels Escape's default, so the kit's Dialog, Popover and the
 *   other overlays, which ignore an Escape something already canceled, stay open. The first Escape
 *   disarms and a second one closes the overlay, as in React Fuse.
 * - Forms and focus: Button's. `type` is `"button"` unless `props.type` says otherwise.
 *   `disabled` and `pending` draw the button disarmed and ignore presses.
 *
 * **Decided differences from React Fuse**
 *
 * - The consumer's model owns `armed`, where React Fuse keeps it in the component, as the kit keeps
 *   value and open state in the consumer's model. React Fuse disarms when `disabled` or `isPending`
 *   turns on. Here a disabled or pending button draws disarmed whatever `armed` says, and the
 *   consumer clears `armed` when it disables the button or starts the action, or the button shows
 *   armed again once it is enabled.
 * - No `isVisuallyDisabled`: Fuse's Button for Effect UI has none, as its record says.
 * - The button handles `keydown` and `blur` itself, so it throws at render when the element already
 *   handles either, as the kit's Button does for `click`. React Fuse calls the consumer's
 *   `onKeyDown` and `onBlur` after its own.
 */
import * as Predicate from "effect/Predicate";
import type * as Html from "effect/ui/html/Html";
import type { ButtonElement } from "effect/ui/kit";
import * as View from "effect/ui/View";

import { confirmButtonVariants } from "@elmeragroup/fuse-core/components/confirm-button/confirm-button-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { Button } from "./button";
import type { ButtonOptions } from "./button";

/**
 * Options for `ConfirmButton`: Button's options without `onPress`, the consumer's `armed`, the
 * messages, and the labels.
 *
 * @template Msg - The message the button sends.
 * @template R - The element's requirements.
 */
export type ConfirmButtonOptions<Msg, R> = Omit<ButtonOptions<Msg, R>, "onPress"> & {
  /**
   * Whether the button is armed, from the consumer's model. A disabled or pending button draws
   * disarmed whatever this says, so clear it when the button is disabled or its action starts.
   */
  readonly armed: boolean;
  /** The message the first press sends. The consumer's `update` sets `armed`. */
  readonly onArm: NoInfer<Msg>;
  /** The message the second press sends. The consumer's `update` clears `armed` and acts. */
  readonly onConfirm: NoInfer<Msg>;
  /**
   * The message Escape and focus leaving the button send while armed. The consumer's `update`
   * clears `armed`.
   */
  readonly onDisarm: NoInfer<Msg>;
  /** The label at rest. */
  readonly children?: View.Input<Msg> | undefined;
  /** The label while armed. When left out, the label at rest stays. */
  readonly armedChildren?: View.Input<Msg> | undefined;
  /**
   * The `aria-label` while armed, and the text a live region announces when the button arms. When
   * left out, a text `armedChildren` is announced, then the button's own `aria-label`.
   */
  readonly armedAriaLabel?: string | undefined;
};

/**
 * Each run of text in `label` drawn in a `<span>` keyed by `state`, and each element as it is. The
 * kit's `View.build` joins adjacent text into one run first, so `["Delete ", count, " items"]` is
 * one span and one flex item. A run of only whitespace stays bare, so it adds no flex item and no
 * gap.
 */
const labelNodes = <Msg>(
  h: Html.H<Msg>,
  label: View.Input<Msg>,
  state: "rest" | "armed"
): ReadonlyArray<View.Input<Msg>> =>
  View.build(h.span, [label]).children.map((node, index) =>
    node._tag === "Text" && node.text.trim() !== ""
      ? h.span.key(`${state}-${String(index)}`).children(node.text)
      : node
  );

/**
 * Fuse's ConfirmButton: a Button that sends `onArm` on the first press and `onConfirm` on the
 * second. It returns the `Button` call's own result, the `<button>` builder.
 *
 * @template Msg - The message the button sends.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - Button's options, `armed`, the messages and the labels.
 * @returns The `<button>` builder.
 */
export const ConfirmButton = <Msg, R = never>(
  h: Html.H<Msg>,
  options: ConfirmButtonOptions<Msg, R>
): ButtonElement<Msg, R> => {
  const { armed, onArm, onConfirm, onDisarm, children, armedChildren, armedAriaLabel, ...button } = options;
  const inert = button.pending === true || button.props?.disabled === true;
  const isArmed = armed && !inert;
  const swapsLabel = isArmed && armedChildren !== undefined;
  const label = labelNodes(h, swapsLabel ? armedChildren : children, swapsLabel ? "armed" : "rest");
  return Button<Msg, R>(h, { ...button, onPress: isArmed ? onConfirm : onArm }).forward((node) => {
    if (node.handlers.keydown !== undefined || node.handlers.blur !== undefined) {
      throw new Error(
        "ConfirmButton: the element already handles keydown or blur, which ConfirmButton would replace"
      );
    }
    const restLabel = node.elementAttrs["aria-label"];
    const announcement = armedAriaLabel ?? (Predicate.isString(armedChildren) ? armedChildren : restLabel);
    const drawn = node
      .attrs({
        "data-armed": isArmed ? "true" : undefined,
        "aria-label": isArmed ? announcement : restLabel,
        // Before Button's recipe merges in, so the order is Button's recipe, this one, then the
        // consumer's classes, as React Fuse merges them.
        class: cn(confirmButtonVariants({ variant: button.variant ?? "default" }), node.elementAttrs.class),
      })
      .children(
        ...label,
        isArmed && announcement
          ? h.span.attr("aria-live", "polite").class("sr-only").children(announcement)
          : null
      );
    return isArmed
      ? drawn
          .on("keydown", ({ key }) => (key === "Escape" ? onDisarm : undefined), { preventDefault: true })
          .on("blur", onDisarm)
      : drawn;
  });
};
