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
 * - Forms and focus: Button's. `type` is `"button"` unless `props.type` says otherwise. The arming
 *   press cancels the button's native activation, so a `"submit"` or `"reset"` button submits or
 *   resets its form only on the confirming press. `disabled` and `pending` draw the button disarmed
 *   and ignore presses.
 * - Held Enter: the button cancels each auto-repeat of a held Enter and sends nothing for it, so
 *   holding Enter arms the button once and never confirms it.
 *
 * **Decided differences from React Fuse**
 *
 * - The consumer's model owns `armed`, where React Fuse keeps it in the component, as the kit keeps
 *   value and open state in the consumer's model. React Fuse disarms when `disabled` or `isPending`
 *   turns on. Here a disabled or pending button draws disarmed whatever `armed` says, and the
 *   consumer clears `armed` when it disables the button or starts the action, or the button shows
 *   armed again once it is enabled.
 * - No `isVisuallyDisabled`: Fuse's Button for Effect UI has none, as its record says.
 * - A held Enter never confirms the button, and the arming press never submits or resets its
 *   form, whichever of the two React Fuse's ConfirmButton still does.
 * - The button handles `keydown`, `blur` and `click` itself, so it throws at render when the
 *   element already handles any of them, as the kit's Button does for `click`. React Fuse calls the
 *   consumer's `onKeyDown` and `onBlur` after its own.
 * - The held Enter guard is the element's mount, and Effect UI gives an element one mount of the
 *   consumer's, so the button throws at render when the element already has one. Put that mount on
 *   an element around the button.
 */
import * as Predicate from "effect/Predicate";
import type * as Html from "effect/ui/html/Html";
import type { ButtonElement } from "effect/ui/kit";
import * as View from "effect/ui/View";

import { confirmButtonVariants } from "@elmeragroup/fuse-core/components/confirm-button/confirm-button-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { Button } from "./button";
import type { ButtonOptions } from "./button";
import { GuardRepeatedEnter } from "./internal/enter-repeat-guard";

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
  /**
   * The message the first press sends. The consumer's `update` sets `armed`.
   */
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
  // Only the confirming press goes through Button's `onPress`. The arming press is the button's own
  // click, which cancels the native activation, so a submit or reset button leaves its form alone
  // until it is confirmed. The kit's Button throws on a click handler of the element's own when
  // `focusableWhenDisabled` is set, so the enabled, disarmed button, which that option leaves
  // unchanged, goes without it.
  const arming = !isArmed && !inert;
  const props =
    arming && button.props !== undefined
      ? { ...button.props, focusableWhenDisabled: undefined }
      : button.props;
  return Button<Msg, R>(h, { ...button, props, onPress: isArmed ? onConfirm : undefined }).forward((node) => {
    if (
      node.handlers.keydown !== undefined ||
      node.handlers.blur !== undefined ||
      node.handlers.click !== undefined
    ) {
      throw new Error(
        "ConfirmButton: the element already handles keydown, blur or click, which ConfirmButton handles itself. Send your message from onArm, onConfirm or onDisarm, or handle the event on an element around the button."
      );
    }
    // `onMount` throws on a second mount of the consumer's, and only a component's part adds a mount
    // of its own beside it, which a plain function such as this one cannot make.
    if (node.mount !== undefined) {
      throw new Error(
        `ConfirmButton: the element already has the mount ${node.mount.name}, and an element takes one. ConfirmButton's held Enter guard is that mount, so put yours on an element around the button.`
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
    // A native button presses itself on each auto-repeated Enter, so a held Enter would arm the
    // button and then confirm it. The guard cancels each repeat and sends nothing, so only a fresh
    // press acts.
    const keyed = drawn
      .onMount(GuardRepeatedEnter())
      .on("keydown", ({ key }) => (key === "Escape" && isArmed ? onDisarm : undefined), {
        preventDefault: true,
      });
    return isArmed
      ? keyed.on("blur", onDisarm)
      : arming
        ? keyed.on("click", onArm, { preventDefault: true })
        : keyed;
  });
};
