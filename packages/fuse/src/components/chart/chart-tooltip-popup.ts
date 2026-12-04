"use client";

/**
 * What every chart family's tooltip shares around its own anchor: the positioner's placement rules,
 * the dismissal filter, the popup's look and its overflow watch. It reads no Root context.
 */
import { useState } from "react";

import {
  overlayPopupMotionClass,
  overlayPopupSurfaceClass,
  overlayPositionerClass,
} from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { tooltipShellClass } from "@elmeragroup/fuse-core/styles/inner-corner/tooltip";
import { tv } from "@elmeragroup/fuse-core/styles/tv";

import { TOOLTIP_EDGE } from "./layout/tooltip-place";
import type { PlaceSize } from "./layout/tooltip-place";

/**
 * The positioner props every chart tooltip starts from. The popup prefers the top and flips to the
 * opposite side, or shifts along its side, to stay in the viewport. When neither the preferred side
 * nor its opposite holds its content, as at 400 % zoom, it sits beside its anchor, and when no side
 * does, it overlays the plot. Base UI's flip adds 1 px to the collision padding, and 1 px more on
 * the side opposite the preferred top, so these paddings make every flip test read `TOOLTIP_EDGE`,
 * the same 8 px inset the overlay offset tests.
 */
export const TOOLTIP_POSITIONER = {
  side: "top",
  align: "center",
  collisionAvoidance: { side: "flip", align: "shift", fallbackAxisSide: "end" },
  collisionPadding: {
    top: TOOLTIP_EDGE - 1,
    right: TOOLTIP_EDGE - 1,
    bottom: TOOLTIP_EDGE - 2,
    left: TOOLTIP_EDGE - 1,
  },
  "data-slot": "chart-tooltip-positioner",
  className: overlayPositionerClass,
} as const;

/** The dismissal Base UI reports when the tooltip would close: its reason and the event behind it. */
type TooltipDismissal = { readonly reason: string; readonly event: Event };

/**
 * Whether a dismissal Base UI reports belongs to the chart instead. A press on the chart itself
 * picks or pins a datum, so it never closes the tooltip from outside. Every other dismissal, such as
 * a press outside the chart or Escape with focus elsewhere, runs the store's `dismiss`.
 *
 * @param details - Base UI's dismissal details.
 * @param chart - The chart Root's element, or null before it mounts.
 * @returns True when the chart handles the press itself.
 */
export function chartTakesPress(details: TooltipDismissal, chart: HTMLElement | null): boolean {
  const target = details.event.target;
  return details.reason === "outside-press" && target instanceof Node && chart?.contains(target) === true;
}

/**
 * The popup's `data-input` for the kind of pointer the user last used. Touch and pen mark it
 * `"touch"`, so the popup lets taps and scrubs through to the plot unless it scrolls.
 *
 * @param input - The store's last pointer type, or `null` before any.
 * @returns `"touch"` under touch or pen, or `undefined` to write none.
 */
export function tooltipInput(input: string | null): "touch" | undefined {
  return input === "touch" || input === "pen" ? "touch" : undefined;
}

/** How a chart popup opens and closes: as an overlay, as the live readout's entrance, or at once. */
export type TooltipMotion = "overlay" | "entrance" | "none";

/**
 * What opened a popup, kept while it stays open, so a step by another input while it shows
 * changes nothing.
 *
 * @template TSource - The sources of the family's store.
 * @param open - Whether the popup is open.
 * @param source - What moved the active item last, or null.
 * @returns What opened the popup, or `null` while it is closed.
 */
export function useTooltipOpenedBy<TSource extends string>(
  open: boolean,
  source: TSource | null
): TSource | null {
  const [opened, setOpened] = useState<TSource | null>(null);
  const next = open ? (opened ?? source) : null;
  if (next !== opened) setOpened(next);
  return next;
}

/**
 * The popup's classes: Fuse's overlay surface and shell, then the chart popup's own look in the
 * variant and its motion, then the consumer's.
 *
 * @param variant - The popup's surface.
 * @param motion - How the popup opens and closes, as the recipe's `motion` axis describes.
 * @param className - The consumer's classes.
 * @returns The class list.
 */
export function tooltipPopupClass(
  variant: "default" | "frosted",
  motion: TooltipMotion,
  className: string | undefined
): string {
  return cn(overlayPopupSurfaceClass, tooltipShellClass, tooltipPopup({ variant, motion }), className);
}

/**
 * The viewport's size, which every side test and the popup's place along its side keep inside.
 *
 * @returns The layout viewport's width and height in CSS pixels.
 */
export function viewportSize(): PlaceSize {
  return { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight };
}

/**
 * The popup's corner and padding, and its fill per variant. Frosted glass lets the plot show
 * through a translucent popover fill and blurs it. It sits on the utilities layer with the overlay
 * fill it replaces, so the class merge drops the opaque fill. A translucent fill keeps the surface
 * beneath it, so frosted glass also drops the popover `--surface` the overlay fill states.
 *
 * The `motion` axis sets how the popup opens and closes:
 *
 * - `"overlay"` is for a Base UI popup. It takes Fuse's overlay transitions, which reverse when the
 *   popup opens or closes partway through.
 * - `"entrance"` is for the live readout, which mounts open and unmounts at once, so it has no close to
 *   interrupt. It fades, zooms and drops in on mount, on `data-open`, as a keyframe animation. The
 *   readout writes its own `translate` and `transform-origin` every frame and the keyframes move
 *   `transform`, so the readout keeps pace with the crosshair while it enters.
 * - `"none"` is for a popup a key opened, which shows at once with no transition. A Base UI popup
 *   takes `"overlay"` again once it closes, so its exit still fades. A popup that closes under
 *   `"none"` is transparent from its first closed frame, with no exit, as when a chart's surface
 *   leaves view. The live readout unmounts at once when it closes, so it has no exit.
 */
const tooltipPopup = tv({
  // The chart popup has an 8 px radius and 8 px of block padding. It is never taller than the room
  // Base UI measures on its side, and scrolls past it.
  base: "max-h-[calc(100dvh-16px)] overflow-y-auto overscroll-contain rounded-lg py-2 [--shell-inner:max(0px,--theme(--radius-lg)-var(--surface-pad-md))] data-[input=touch]:not-data-scrolls:pointer-events-none",
  variants: {
    variant: {
      default: "",
      frosted:
        "supports-backdrop-filter:backdrop-blur-md bg-popover/70 [--surface-muted-foreground:inherit] [--surface:inherit]",
    },
    motion: {
      none: "data-closed:opacity-0",
      overlay: overlayPopupMotionClass,
      entrance:
        "data-[side=bottom]:slide-in-from-top-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95",
    },
  },
});

/**
 * Marks the popup with `data-scrolls` while its content overflows it. Under touch the popup lets
 * taps and scrubs through to the plot, except while it scrolls, when it takes the finger so a drag
 * scrolls it. Content that grows inside a popup at its height cap, or at a height a consumer set,
 * leaves the popup's size alone, so the observer follows each of the popup's children as well.
 */
export function watchOverflow(popup: HTMLDivElement | null): (() => void) | undefined {
  if (popup === null) return undefined;
  const mark = () => popup.toggleAttribute("data-scrolls", popup.scrollHeight > popup.clientHeight);
  const sizes = new ResizeObserver(mark);
  sizes.observe(popup);
  for (const child of popup.children) sizes.observe(child);
  const children = new MutationObserver((records) => {
    for (const { addedNodes, removedNodes } of records) {
      for (const node of removedNodes) if (node instanceof Element) sizes.unobserve(node);
      for (const node of addedNodes) if (node instanceof Element) sizes.observe(node);
    }
    mark();
  });
  children.observe(popup, { childList: true });
  return () => {
    sizes.disconnect();
    children.disconnect();
  };
}
