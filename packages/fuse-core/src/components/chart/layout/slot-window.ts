/**
 * The effective x window. `xRange` names its first and last slot, and the window is the domain's
 * slots between them. The listbox walks the window, its y domains read the window's rows, and an
 * active slot keeps its x across new data.
 */
import type { ChartScalar } from "../chart-types";
import { instantOf, linearOf, slotCount, slotOf } from "./x-domain";
import type { XDomain } from "./x-domain";

/** A run of slots, both ends inclusive. */
export type SlotWindow = { readonly first: number; readonly last: number };

/**
 * The window a range selects. A time axis keeps every slot that overlaps the span from the first
 * value's slot to the last value's slot, so an instant a millisecond late still finds its slot. A
 * linear axis keeps every slot whose number lies between the two values, both inclusive. A
 * category axis needs both values to exist. When no slot remains, or no range is set, the window is
 * the whole domain.
 *
 * @param domain - The x domain.
 * @param range - The first and last x values, or undefined.
 * @returns The window, or null for an empty domain.
 */
export function effectiveWindow(
  domain: XDomain,
  range: readonly [ChartScalar, ChartScalar] | undefined
): SlotWindow | null {
  const count = slotCount(domain);
  if (count === 0) return null;
  const whole = { first: 0, last: count - 1 };
  if (range === undefined) return whole;
  if (domain.kind === "category") {
    const a = slotOf(domain, range[0]);
    const b = slotOf(domain, range[1]);
    if (a === -1 || b === -1) return whole;
    return { first: Math.min(a, b), last: Math.max(a, b) };
  }
  if (domain.kind === "linear") {
    // An invalid number makes both bounds NaN, so no slot lies between them and the window is whole.
    const low = Math.min(linearOf(range[0]), linearOf(range[1]));
    const high = Math.max(linearOf(range[0]), linearOf(range[1]));
    const first = domain.values.findIndex((value) => value >= low);
    const last = domain.values.findLastIndex((value) => value <= high);
    return first === -1 || last < first ? whole : { first, last };
  }
  // An invalid instant makes both bounds NaN, so no slot overlaps and the window is whole.
  const from = Math.min(instantOf(range[0]), instantOf(range[1]));
  const to = Math.max(instantOf(range[0]), instantOf(range[1]));
  const inside = domain.starts.flatMap((start, slot) =>
    (domain.ends[slot] ?? start) > from && start <= to ? [slot] : []
  );
  const [first] = inside;
  return first === undefined ? whole : { first, last: inside.at(-1) ?? first };
}

/** The listbox keys that move the active slot. */
export type SlotStep = "next" | "previous" | "page-next" | "page-previous" | "first" | "last";

/**
 * The slot move a key makes: the arrows along the slot axis, the page keys, Home and End. Arrow
 * directions are physical, so time runs left to right under `dir="rtl"` too, and horizontal bars
 * list their categories top to bottom.
 *
 * @param orientation - The chart's orientation.
 * @param key - The key's `key`.
 * @returns The step, or undefined for any other key.
 */
export function slotStepOf(orientation: "vertical" | "horizontal", key: string): SlotStep | undefined {
  switch (key) {
    case "ArrowRight":
      return orientation === "vertical" ? "next" : undefined;
    case "ArrowLeft":
      return orientation === "vertical" ? "previous" : undefined;
    case "ArrowDown":
      return orientation === "horizontal" ? "next" : undefined;
    case "ArrowUp":
      return orientation === "horizontal" ? "previous" : undefined;
    case "PageDown":
      return "page-next";
    case "PageUp":
      return "page-previous";
    case "Home":
      return "first";
    case "End":
      return "last";
    default:
      return undefined;
  }
}

/**
 * The series-focus move a key makes, across the axis the slots run along: down or right to the next
 * series.
 *
 * @param orientation - The chart's orientation.
 * @param key - The key's `key`.
 * @returns 1, -1, or undefined for any other key.
 */
export function seriesStepOf(orientation: "vertical" | "horizontal", key: string): 1 | -1 | undefined {
  if (orientation === "vertical") return key === "ArrowDown" ? 1 : key === "ArrowUp" ? -1 : undefined;
  return key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : undefined;
}

/**
 * Moves the active slot inside the window. A page is `max(1, round(count / 10))` slots, where count
 * is the window's slot count, so 2 of 24 and 37 of 365. Moves stop at the window's ends.
 *
 * @param window - The effective window.
 * @param slot - The active slot.
 * @param step - The key's move.
 * @returns The new active slot.
 */
export function stepSlot(window: SlotWindow, slot: number, step: SlotStep): number {
  const page = Math.max(1, Math.round((window.last - window.first + 1) / 10));
  const clamp = (target: number): number => Math.max(window.first, Math.min(window.last, target));
  switch (step) {
    case "next":
      return clamp(slot + 1);
    case "previous":
      return clamp(slot - 1);
    case "page-next":
      return clamp(slot + page);
    case "page-previous":
      return clamp(slot - page);
    case "first":
      return window.first;
    case "last":
      return window.last;
  }
}

/**
 * The active slot after new data. The slot keeps its x, and when that x leaves the window, the
 * window's first slot becomes active.
 *
 * @param domain - The new domain.
 * @param window - The new effective window.
 * @param x - The active slot's x before the update, as `slotX` reported it.
 * @returns The new active slot.
 */
export function keepSlot(domain: XDomain, window: SlotWindow, x: ChartScalar): number {
  const slot = slotOf(domain, x);
  return slot >= window.first && slot <= window.last ? slot : window.first;
}
