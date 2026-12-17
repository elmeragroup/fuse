"use client";

import type { ComponentProps, ReactElement, ReactNode } from "react";

import { Button as ButtonPrimitive } from "@base-ui/react/button";
import type { VariantProps } from "tailwind-variants";

import { buttonVariants } from "@elmeragroup/fuse-core/components/button/button-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { useMergedRefs } from "../../hooks/use-merged-refs";
import { usePredictedEvents } from "../../hooks/use-predicted-events";
import { SpinnerGap } from "../../icons/generated/spinner-gap";
import { definedProps } from "../../internal/defined-props";
import type { SkeletonPart } from "../../theme/tokens/skeleton-roles";

/** Every Button `size`: the label sizes and the square `icon*` sizes. */
export type ButtonSize = NonNullable<VariantProps<typeof buttonVariants>["size"]>;

/** The square icon-only sizes. A button at one of them requires an `aria-label`. */
export type IconButtonSize = Extract<ButtonSize, `icon${string}`>;

/** The label sizes: `xs`, `sm`, `default` and `lg`. */
export type LabelButtonSize = Exclude<ButtonSize, IconButtonSize>;

type ButtonPrimitiveProps = Omit<ComponentProps<typeof ButtonPrimitive>, "className">;

type ButtonSharedProps = ButtonPrimitiveProps & {
  /**
   * The label and icons. Name the action with a verb and its object. Mark a leading icon
   * with `data-icon="inline-start"` and a trailing one
   * with `data-icon="inline-end"`, and that side takes the narrower icon padding. A custom icon
   * component must pass `data-icon` through to the element it renders. An SVG without a `size-*`
   * class renders at 16px, or 12px at the `xs` and `icon-xs` sizes. Any `size-*` class opts out,
   * `size-auto` included, and `w-*` or `h-*` alone does not. An SVG without a `viewBox` clips at
   * that size instead of scaling. Give it `size-auto` to keep its own `width` and `height`, or
   * restore the `viewBox`.
   */
  children?: ReactNode;
  /**
   * The fill and text color. Give a view or dialog one main action and place it last. The theme
   * sets the `"outline"` border. The `"outline"` variant sets no fill at rest, so the button shows
   * the background under it unless a class fills it. On a block filled with `primary` or
   * `secondary`, use `"ghost"` for the quiet action. At rest, it inherits the block's text color.
   * The `"outline"` border does not inherit that color. `"link"` draws a line under the label's
   * text at rest and keeps the button's height and padding, for a link in a row of buttons. An
   * icon gets no line. For a link inside a sentence, use `Link`.
   */
  variant?: VariantProps<typeof buttonVariants>["variant"];
  /**
   * Extra classes, merged last through `cn`. On a tinted block, `bg-card` fills an outline button
   * with the card color and keeps its hover fill. A `px-*` class replaces the label padding only.
   * The icon side keeps its own padding, which `has-data-[icon=inline-start]:pl-*` or
   * `has-data-[icon=inline-end]:pr-*` replaces.
   */
  className?: string;
  /**
   * Whether the button looks and announces disabled while it stays interactive. It stamps
   * `aria-disabled`, and an explicit `aria-disabled` wins. Click, keyboard and focus still work,
   * and a Tooltip on the button still opens. Use it for an action that explains on activation why
   * it is unavailable. Explain why beside the button too.
   */
  isVisuallyDisabled?: boolean;
  /**
   * Whether an action is in flight. A pending button blocks activation, dims, and stamps
   * `data-pending` and `aria-busy`. It stays in the focus order, so a keyboard user is still on it
   * when the result arrives. `focusableWhenDisabled={false}` takes it out of the focus order.
   * `aria-busy` announces nothing, so say what is happening in the label, such as "Saving", or in a
   * `role="status"` region outside the button. Put a label that changes with the state in its own
   * element, such as `<span>{label}</span>`. Page translation replaces a bare text child with its
   * own nodes, so React's update to the old text node never shows.
   */
  isPending?: boolean;
  /**
   * What a pending button shows in its leading icon position. Without it, a spinner shows there and
   * the button's leading and bare icons hide, while a `data-icon="inline-end"` icon stays. A node
   * replaces the spinner and does not animate on its own. `null` or `false` shows nothing and hides
   * nothing, so the call site draws its own pending state. Fade that content with
   * `group-data-pending/button:opacity-0`, not `invisible`, which drops the label from the
   * accessible name, and give an overlay no `data-icon`.
   */
  pendingIndicator?: ReactNode;
  /** Pixels added to every side of the hit rect when predicting pointer intent. */
  predictionZoneSize?: number;
  /**
   * Called once when the pointer's predicted path enters the inflated hit rect, for prefetching.
   * Browsers without pointer prediction never call it.
   */
  onIntent?: () => void;
};

/**
 * Props for a `Button` with a visible label, at a label size. A wrapper that supplies its own label
 * types its props as `Omit<LabelButtonProps, "children">`.
 */
export type LabelButtonProps = ButtonSharedProps & {
  /** The height and padding. Use small sizes for dense rows. The square `icon*` sizes require an `aria-label`. */
  size?: LabelButtonSize;
};

/** Props for a square icon-only `Button`: an `icon*` size and the `aria-label` that names it. */
export type IconButtonProps = ButtonSharedProps & {
  /** The height and padding. Use small sizes for dense rows. The square `icon*` sizes require an `aria-label`. */
  size: IconButtonSize;
  /** The name of the icon-only button. Give its Tooltip the same text. */
  "aria-label": string;
};

/**
 * Props for `Button`, the union `LabelButtonProps | IconButtonProps`. `Omit` on this union
 * collapses it and lets an icon size through without its name. Omit from {@link LabelButtonProps}
 * or {@link IconButtonProps} instead, or distribute the omit over the union.
 */
export type ButtonProps = LabelButtonProps | IconButtonProps;

/**
 * A button that triggers an action. `children` lists the icon rules. To render a link, pass
 * `render={<a href="…" />}` and `nativeButton={false}`.
 *
 * A long label wraps when the button is narrower than the label. In a row with the `flex` or
 * `inline-flex` class that doesn't wrap, a button beside other content keeps its one-line width, up
 * to the row's width, unless it sets its own width. Add `flex-wrap` to the row to let its buttons
 * move onto new lines and their labels wrap, or `shrink` to the button to let its label wrap in the
 * space the row has left.
 *
 * A wrapper in such a row can still shrink when it holds a single button or turns into a row only
 * at a breakpoint, so its labels wrap or its buttons run past it. Add `shrink-0` to the wrapper,
 * with the same breakpoint, such as `sm:shrink-0`, to keep it as wide as its buttons.
 */
export function Button({
  className,
  // Restates the recipe's defaults so the API extractor records them, until it reads recipe
  // defaults itself (elmeragroup/internal#39).
  variant = "default",
  size = "default",
  isVisuallyDisabled = false,
  disabled = false,
  isPending = false,
  pendingIndicator,
  predictionZoneSize = 30,
  onIntent,
  onMouseDown,
  children,
  ref,
  ...props
}: ButtonProps): ReactElement {
  const { ref: predictedRef } = usePredictedEvents({
    predictionZoneSize,
    onIntent,
    enabled: !disabled && !isPending && !isVisuallyDisabled && onIntent !== undefined,
  });
  const mergedRef = useMergedRefs(ref, onIntent === undefined ? null : predictedRef);
  // `null` and `false` opt out of the indicator and of the icon swap; every other value, `0`
  // included, is a node to show, and `undefined` is the default spinner.
  const showsIndicator = isPending && pendingIndicator !== null && pendingIndicator !== false;

  return (
    <ButtonPrimitive
      data-slot="button"
      data-size={size}
      data-pending={isPending || undefined}
      // Present only while an indicator renders. The recipe's icon swap selects on it, so a
      // `null` indicator hides nothing.
      data-pending-indicator={showsIndicator || undefined}
      disabled={disabled || isPending}
      // A pending button stays in the focus order and announces busy: Base UI then drops the
      // native `disabled`, stamps `aria-disabled` and `data-disabled` and still cancels click
      // and keyboard activation. Both keys are omitted, not undefined, when not pending, so a
      // consumer's own `focusableWhenDisabled` for a plain `disabled` button passes through the
      // later {...definedProps(props)} spread, where an explicit value also wins while pending.
      {...definedProps({
        focusableWhenDisabled: isPending || undefined,
        "aria-busy": isPending || undefined,
      })}
      // Announced as unavailable without being disabled: the button still activates so
      // the flow that explains itself can run. An explicit consumer value wins through the
      // later {...definedProps(props)} spread. When not visually disabled the key is omitted,
      // not undefined, so Base UI's own aria-disabled (focusableWhenDisabled, non-native
      // disabled) survives.
      {...definedProps({ "aria-disabled": isVisuallyDisabled || undefined })}
      className={cn(buttonVariants({ variant, size }), className)}
      onMouseDown={(event) => {
        if (isVisuallyDisabled) {
          event.preventDefault();
        }
        onMouseDown?.(event);
      }}
      // Filtered so a forwarded undefined cannot erase what Base UI's Button sets itself,
      // such as aria-disabled, type and role.
      {...definedProps(props)}
      data-skeleton-part={"button" satisfies SkeletonPart}
      ref={mergedRef}>
      {children}
      {showsIndicator ? (
        // Decorative: the state is announced through aria-busy and the label. The slot is a
        // leading icon, so the icon edge tightens the start inset as for any inline-start child,
        // and the recipe hides the button's own leading and bare SVG children while it shows. A
        // consumer's node renders in the same slot, so it gets the same place and the same
        // aria-hidden; only the default spinner animates. `null` never reaches this branch, so
        // the coalescing only fills in `undefined`.
        // It renders after the children and `order-first` moves it to the leading edge, so React
        // appends it instead of inserting it before the first child. Page translation (Chrome's
        // built-in translate) replaces a bare text child with its own `<font>` nodes, and an
        // insert before the detached text node threw `NotFoundError` and unmounted the tree.
        // `order` needs the root's flex layout, so a `className` that replaces `inline-flex` with
        // `block` or `inline-block` moves the indicator after the label.
        <span
          data-slot="button-pending-indicator"
          data-icon="inline-start"
          aria-hidden
          className="pointer-events-none order-first inline-flex shrink-0 items-center justify-center">
          {pendingIndicator ?? <SpinnerGap className="animate-spin" />}
        </span>
      ) : null}
    </ButtonPrimitive>
  );
}

Button.displayName = "Button";
