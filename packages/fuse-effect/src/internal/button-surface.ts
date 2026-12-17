import type * as Html from "effect/ui/html/Html";
import type { ButtonProps } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import { SpinnerGap } from "@elmeragroup/fuse-core/icons/phosphor/spinner-gap";

import { phosphorIcon } from "./phosphor-icon";
import { attributed, styled, withDefaults, withForward } from "./styled";
import type { WrittenAttributes } from "./styled";

/*
 * Fuse's button, shared by Button, ConfirmButton, InputGroup's buttons and the parts drawn as a
 * button, such as a toast's action. It resolves the options into one state, then draws the recipe
 * and the state's attributes on any builder a kit part takes, through `styled`'s helpers. Button
 * leaves the native state to the kit's `Button`, and the rest write it from `nativeButtonAttributes`.
 */

const spinner = phosphorIcon(SpinnerGap);

/** What a pending button shows in its leading icon place. */
export type PendingIndicator<Msg> =
  /** The spinner, which also hides the button's leading and bare icons. */
  | { readonly _tag: "Spinner" }
  /** The consumer's content, which replaces the spinner. */
  | { readonly _tag: "Content"; readonly content: View.Input<Msg> }
  /** Nothing, and nothing hidden, so the view draws its own pending state. */
  | { readonly _tag: "None" };

/** A button's state: enabled, disabled, or pending, which is disabled with an indicator. */
export type ButtonStatus<Msg> =
  | { readonly _tag: "Enabled" }
  /** `focusable` keeps the button in the tab order with `aria-disabled`. */
  | { readonly _tag: "Disabled"; readonly focusable: boolean }
  | { readonly _tag: "Pending"; readonly focusable: boolean; readonly indicator: PendingIndicator<Msg> };

/** An enabled button's state. */
export const ENABLED: ButtonStatus<never> = { _tag: "Enabled" };

/** What `buttonStatus` reads: the kit's `disabled` and `focusableWhenDisabled`, and the pending state. */
export type ButtonStatusOptions<Msg> = {
  readonly disabled?: boolean | undefined;
  readonly focusableWhenDisabled?: boolean | undefined;
  readonly pending?: boolean | undefined;
  readonly pendingIndicator?: View.Input<Msg> | undefined;
};

/**
 * The state of a button with these options. A pending button is disabled, and stays focusable
 * unless `focusableWhenDisabled` is `false`, the kit's pending pattern. A disabled one is focusable
 * only with `focusableWhenDisabled`. A pending indicator left out is the spinner, and `null` or
 * `false` is none.
 *
 * @template Msg - The message the indicator's content sends.
 * @param options - The options.
 * @returns The state.
 */
export const buttonStatus = <Msg>(options: ButtonStatusOptions<Msg>): ButtonStatus<Msg> => {
  const { pendingIndicator } = options;
  if (options.pending === true)
    return {
      _tag: "Pending",
      focusable: options.focusableWhenDisabled !== false,
      indicator:
        pendingIndicator === undefined
          ? { _tag: "Spinner" }
          : pendingIndicator === null || pendingIndicator === false
            ? { _tag: "None" }
            : { _tag: "Content", content: pendingIndicator },
    };
  if (options.disabled === true)
    return { _tag: "Disabled", focusable: options.focusableWhenDisabled === true };
  return ENABLED;
};

/**
 * Whether a button in this state stays in the tab order while it takes no press.
 *
 * @param status - The state.
 * @returns `true` for a focusable disabled or pending button.
 */
export const isFocusableWhenInert = (status: ButtonStatus<unknown>): boolean =>
  status._tag !== "Enabled" && status.focusable;

/**
 * The native attributes the kit's `Button` writes for a button in this state, for a button it
 * does not draw: `type`, `aria-disabled` while focusable and disabled, `data-disabled`, and the
 * native `disabled` otherwise. An `undefined` value removes the attribute.
 *
 * @param status - The state.
 * @param type - The native type.
 * @returns The attributes.
 */
export const nativeButtonAttributes = (
  status: ButtonStatus<unknown>,
  type: NonNullable<ButtonProps["type"]>
): WrittenAttributes => {
  const inert = status._tag !== "Enabled";
  const focusable = isFocusableWhenInert(status);
  return {
    type,
    "aria-disabled": focusable ? "true" : undefined,
    "data-disabled": inert ? "" : undefined,
    disabled: inert && !focusable ? "" : undefined,
  };
};

/**
 * The marks a pending button carries, by its indicator: `data-pending-indicator` while one shows.
 * The recipe hides the leading icons under `data-pending-indicator`, so a button without an
 * indicator removes one the builder holds.
 */
const PENDING_MARKS = {
  Spinner: { "data-pending": "true", "data-pending-indicator": "true" },
  Content: { "data-pending": "true", "data-pending-indicator": "true" },
  None: { "data-pending": "true", "data-pending-indicator": undefined },
} satisfies Record<PendingIndicator<unknown>["_tag"], WrittenAttributes>;

/** The marks a button that is not pending carries: no `data-pending-indicator`. */
const NO_INDICATOR: WrittenAttributes = { "data-pending-indicator": undefined };

/** How `drawButton` draws a button. */
export type ButtonLook = {
  /** The recipe's classes, which the consumer's class merges over. */
  readonly recipe: string;
  /** The size `data-size` names. */
  readonly size: string;
  /** The state. */
  readonly status: ButtonStatus<unknown>;
  /** Whether the label wraps, which writes `data-wrap`; see `wrap` on `Button`'s options. */
  readonly wrap?: boolean | undefined;
};

/**
 * Draws Fuse's button look on the builder a part takes, whatever its builder class: the recipe,
 * `data-size`, `data-skeleton-part`, `data-wrap` with `wrap`, and while pending `data-pending`,
 * `aria-busy` and, with an indicator, `data-pending-indicator`. Without an indicator it removes a
 * `data-pending-indicator` the builder holds. It writes `data-slot="button"` unless the element has
 * a slot when it is built, so a part the button is composed on, such as `dialog.trigger`, keeps its
 * own, as under React Fuse's `render={<Button />}`. It writes no native state and no indicator.
 *
 * @param element - The builder.
 * @param look - The recipe, the size, the state and `wrap`.
 * @returns The builder, typed as its `attr` returns it.
 */
export const drawButton = <B extends View.PartTarget<"button">>(
  element: B,
  look: ButtonLook
): ReturnType<B["attr"]> => {
  const { status } = look;
  const marks = status._tag === "Pending" ? PENDING_MARKS[status.indicator._tag] : NO_INDICATOR;
  const drawn = attributed(element, { "data-size": look.size, "data-skeleton-part": "button", ...marks });
  // Written only with `wrap`, so a consumer's own `data-wrap` stays otherwise.
  const marked = look.wrap === true ? attributed(drawn, { "data-wrap": "true" }) : drawn;
  const slotted = withDefaults(marked, { "data-slot": "button" });
  // Written only while pending, so a consumer's own `aria-busy` stays otherwise.
  return styled(
    status._tag === "Pending" ? withForward(slotted, () => ({ attrs: { "aria-busy": "true" } })) : slotted,
    look.recipe
  );
};

/**
 * The pending indicator a button draws after its label: a decorative span at the leading edge,
 * through `order-first`, as React Fuse's is. The label and `aria-busy` carry the state.
 *
 * @template Msg - The message the indicator's content sends.
 * @param h - The consumer's view helper.
 * @param status - The button's state.
 * @returns The span, or `null` unless the button is pending with an indicator.
 */
export const pendingIndicatorOf = <Msg>(h: Html.H<Msg>, status: ButtonStatus<Msg>) => {
  if (status._tag !== "Pending" || status.indicator._tag === "None") return null;
  return h.span
    .attrs({
      "data-slot": "button-pending-indicator",
      "data-icon": "inline-start",
      "aria-hidden": "true",
    })
    .class("pointer-events-none order-first inline-flex shrink-0 items-center justify-center")
    .children(
      status.indicator._tag === "Content"
        ? status.indicator.content
        : spinner(h, { element: h.svg.class("animate-spin") })
    );
};
