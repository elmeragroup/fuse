"use client";

/**
 * What every chart family's React tooltip shares around its own anchor: the dismissal filter and
 * what opened the popup. Core's `chart-tooltip-popup` holds the placement rules and the popup's look.
 * It reads no Root context.
 */
import { useState } from "react";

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
