/**
 * Fuse's ConfirmButton for Effect UI: a Button that arms on the first press and confirms on the
 * second.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, so this is a headless component in the kit's style, drawn from Fuse's
 *   button recipe as React Fuse draws its Button. The consumer's model owns `armed`. A press sends
 *   `onArm` while disarmed and `onConfirm` while armed, and Escape and focus leaving the button send
 *   `onDisarm` while armed. Each sends one message, so the consumer's `update` sets `armed` for
 *   `onArm` and clears it for `onConfirm` and `onDisarm`. The button's behavior is the component's
 *   own layer on the consumer's `element`, so a handler or a mount the consumer chains on
 *   `element` runs beside it.
 * - Parts: `button`, with `data-size`, `data-skeleton-part`, `data-armed="true"` while armed, and
 *   the confirm recipe's armed fill for the `destructive` and `success` variants, as in React Fuse.
 *   No overlay: the confirmation is the button's own second state.
 * - Label: `children` is the label at rest and `armedChildren` the label while armed. Each run of
 *   text in them is drawn in a `<span>`, keyed by the state, so arming replaces the span. Page
 *   translation replaces a bare text node with its own nodes, and an update to the old text node
 *   would leave the old label showing. An element in a label stays as given, so give the rest and
 *   armed labels' elements different keys.
 * - Names: while armed, `aria-label` is `armedAriaLabel`, else a text `armedChildren`, else the
 *   `aria-label` of `element`, and a polite live region in the button announces it, as in React
 *   Fuse.
 * - Escape: while armed the button cancels Escape's default, so the kit's Dialog, Popover and the
 *   other overlays, which ignore an Escape something already canceled, stay open. The first Escape
 *   disarms and a second one closes the overlay, as in React Fuse.
 * - Forms and focus: Button's. `type` is `"button"` unless `props.type` says otherwise. The arming
 *   press cancels the button's native activation, so a `"submit"` or `"reset"` button submits or
 *   resets its form only on the confirming press. `disabled` and `pending` draw the button disarmed
 *   and ignore presses. A pending button, and a disabled one with `focusableWhenDisabled`, keeps
 *   focus with `aria-disabled` and cancels its clicks, as Button's does.
 * - Held Enter: the button cancels each auto-repeat of a held Enter and sends nothing for it, so
 *   holding Enter on the button or in a form input arms it once and never confirms it.
 *
 * **Decided differences from React Fuse**
 *
 * - The consumer's model owns `armed`, where React Fuse keeps it in the component, as the kit keeps
 *   value and open state in the consumer's model. React Fuse disarms when `disabled` or `isPending`
 *   turns on. Here a disabled or pending button draws disarmed whatever `armed` says, and the
 *   consumer clears `armed` when it disables the button or starts the action, or the button shows
 *   armed again once it is enabled.
 * - No `isVisuallyDisabled`: Fuse's Button for Effect UI has none, as its record says.
 * - It returns a child component, a `View.Child`, where React Fuse returns its Button element.
 *   Chain attributes, classes, handlers and a mount on `element`, such as
 *   `element: h.button.attr("aria-label", "Delete row")`. Two buttons in one view each need their
 *   own `key`, or a key on `element`, rows of a list included. A `keydown`, `blur` or `click`
 *   handler and a mount on `element` run beside the button's own, as React Fuse calls the
 *   consumer's `onKeyDown` and `onBlur` after its own.
 */
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import type { ButtonElement } from "effect/ui/kit";
import * as UiSchema from "effect/ui/UiSchema";
import type * as View from "effect/ui/View";

import { buttonVariants } from "@elmeragroup/fuse-core/components/button/button-variants";
import { confirmButtonVariants } from "@elmeragroup/fuse-core/components/confirm-button/confirm-button-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import type { ButtonOptions } from "./button";
import {
  buttonStatus,
  drawButton,
  isFocusableWhenInert,
  nativeButtonAttributes,
  pendingIndicatorOf,
} from "./internal/button-surface";
import { labelNodes } from "./internal/confirm-button-label";
import { GuardRepeatedEnter } from "./internal/enter-repeat-guard";
import { builderAttribute, ownerKey, withForward } from "./internal/styled";

/**
 * Options for `ConfirmButton`: Button's options without `onPress`, the consumer's `armed`, the
 * messages, the labels and the key.
 *
 * @template Msg - The message the button sends.
 * @template R - The element's requirements.
 */
export type ConfirmButtonOptions<Msg, R> = Omit<ButtonOptions<Msg, R>, "onPress"> & {
  /**
   * The button's key. Two buttons in one view each need their own `key`, or a key on `element`,
   * rows of a list included. The key set on `element` when left out.
   */
  readonly key?: string | undefined;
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
   * left out, a text `armedChildren` is announced, then the `aria-label` of `element`.
   */
  readonly armedAriaLabel?: string | undefined;
};

/**
 * What a press does, the one thing the button's own layer decides: arm the button, confirm it, or
 * nothing while it is disabled or pending. Button's state, drawn from the shared button surface,
 * writes the rest.
 */
type Press =
  | { readonly _tag: "Resting" }
  /** `label` is the `aria-label` while armed. */
  | { readonly _tag: "Armed"; readonly label: string | undefined }
  /** `cancels` cancels the clicks a focusable disabled button still receives. */
  | { readonly _tag: "Inert"; readonly cancels: boolean };

const ConfirmButtonMessage = UiSchema.TaggedEnum({ Arm: {}, Confirm: {}, Disarm: {} });

const ConfirmButtonEvents = UiSchema.TaggedEnum({ Armed: {}, Confirmed: {}, Disarmed: {} });

/**
 * The button's behavior as a headless component: its `button` part writes the state and handles
 * the presses, Escape, leaving and the held Enter on its own layer, so the consumer's handlers and
 * mount on the same builder keep their slot.
 */
const ConfirmButtonOwner = Html.component({
  name: "FuseConfirmButton",
  model: Schema.Struct({}),
  message: ConfirmButtonMessage,
  events: ConfirmButtonEvents,
}).make({
  init: () => ({}),
  update: {
    Arm: ($) => $.emit(ConfirmButtonEvents.Armed()),
    Confirm: ($) => $.emit(ConfirmButtonEvents.Confirmed()),
    Disarm: ($) => $.emit(ConfirmButtonEvents.Disarmed()),
  },
  parts: (p) => ({
    button: p.part("button", (b, press: Press) => {
      const armed = press._tag === "Armed";
      const marked = b.attr("data-armed", armed ? "true" : undefined);
      const written = (armed && press.label !== undefined ? marked.attr("aria-label", press.label) : marked)
        // A native button presses itself on each auto-repeated Enter, so a held Enter would arm the
        // button and then confirm it. The guard cancels each repeat and sends nothing, so only a
        // fresh press acts.
        .onMount(GuardRepeatedEnter())
        // While armed the button cancels Escape, so an overlay around it, which ignores an Escape
        // something already canceled, stays open.
        .on("keydown", ({ key }) => (key === "Escape" && armed ? ConfirmButtonMessage.Disarm() : undefined), {
          preventDefault: true,
        });
      switch (press._tag) {
        case "Armed":
          return written
            .on("blur", ConfirmButtonMessage.Disarm())
            .on("click", ConfirmButtonMessage.Confirm());
        // The arming press cancels the native activation, so a submit or reset button leaves its
        // form alone until it is confirmed.
        case "Resting":
          return written.on("click", ConfirmButtonMessage.Arm(), { preventDefault: true });
        // A focusable disabled button still receives clicks, so it cancels them, and a submit
        // button does not submit. A natively disabled one receives none.
        case "Inert":
          return press.cancels ? written.on("click", () => undefined, { preventDefault: "always" }) : written;
      }
    }),
  }),
});

/**
 * Fuse's ConfirmButton: a button that sends `onArm` on the first press and `onConfirm` on the
 * second.
 *
 * @template Msg - The message the button sends.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - Button's options, `armed`, the messages, the labels and the key.
 * @returns The button, a child component.
 */
export const ConfirmButton = <Msg, R = never>(h: Html.H<Msg>, options: ConfirmButtonOptions<Msg, R>) => {
  const {
    key,
    armed,
    onArm,
    onConfirm,
    onDisarm,
    children,
    armedChildren,
    armedAriaLabel,
    element,
    variant = "default",
    size = "default",
    wrap,
    pending = false,
    pendingIndicator,
    props = {},
  } = options;
  const status = buttonStatus({ ...props, pending, pendingIndicator });
  const isArmed = armed && status._tag === "Enabled";
  const swapsLabel = isArmed && armedChildren !== undefined;
  const label = labelNodes(h, swapsLabel ? armedChildren : children, swapsLabel ? "armed" : "rest");
  const base: ButtonElement<Msg, R> = element ?? h.button;
  const announcement =
    armedAriaLabel ??
    (Predicate.isString(armedChildren) ? armedChildren : builderAttribute(base, "aria-label"));
  const press: Press = isArmed
    ? { _tag: "Armed", label: announcement }
    : status._tag === "Enabled"
      ? { _tag: "Resting" }
      : { _tag: "Inert", cancels: isFocusableWhenInert(status) };
  return ConfirmButtonOwner<Msg, R>(h, {
    key: ownerKey(key, element),
    onEmit: { Armed: () => onArm, Confirmed: () => onConfirm, Disarmed: () => onDisarm },
    view: (owner) =>
      owner
        .button(
          // Button's recipe, then the confirm recipe, then the consumer's classes, as React Fuse
          // merges them, and Button's native state.
          withForward(
            drawButton(base, {
              recipe: cn(buttonVariants({ variant, size }), confirmButtonVariants({ variant })),
              size,
              status,
              wrap,
            }),
            () => ({ attrs: nativeButtonAttributes(status, props.type ?? "button") })
          ),
          press
        )
        .children(
          ...label,
          pendingIndicatorOf(h, status),
          isArmed && announcement
            ? h.span.attr("aria-live", "polite").class("sr-only").children(announcement)
            : null
        ),
  });
};
