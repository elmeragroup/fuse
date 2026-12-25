// What every chart surface's mount does alike with its keys, focus and presses, as React Fuse's
// chart surfaces share them: the option keys it reads, Escape's dismissal, the tap lift, focus
// entering and leaving, the pointer leaving the popup, a press on the pinned popup, and the focus
// move to the option a keyboard step mounts. Each family's mount adds its own pick and press on top.
import { hasFocus } from "@elmeragroup/fuse-core/dom/active-element";
import { isElement, isHTMLElement, isNode } from "@elmeragroup/fuse-core/dom/dom-node";

/**
 * The key an option's keydown carries, or null for a key with a modifier or a keydown outside an
 * option, which the surface leaves alone.
 *
 * @param event - The keydown.
 * @returns The key, or null.
 */
export const optionKey = (event: KeyboardEvent): string | null =>
  event.ctrlKey || event.altKey || event.metaKey
    ? null
    : isElement(event.target) && event.target.getAttribute("role") === "option"
      ? event.key
      : null;

/**
 * Escape on an option, which dismisses the tooltip while something is active or pinned and keeps
 * the key from an overlay around the chart.
 *
 * @param event - The keydown.
 * @param holds - Whether a point is active or pinned.
 * @param dismiss - Sends the core's dismissal.
 * @returns Whether the key was Escape, which the surface handles no further.
 */
export const escapeDismisses = (event: KeyboardEvent, holds: boolean, dismiss: () => void): boolean => {
  if (event.key !== "Escape") return false;
  if (!holds) return true;
  dismiss();
  event.stopPropagation();
  event.preventDefault();
  return true;
};

/** React Fuse's tap lift on one surface: a tap's focus and its compatibility click act once. */
export type TapLift = {
  /**
   * A mousedown on the surface or its pinned popup, whose focus lands in its own task, so the guard
   * ends once that task does.
   */
  readonly mouseDown: () => void;
  /** A pointerdown, which starts a new press. */
  readonly pointerDown: () => void;
  /** A touch or pen lift that acted, whose compatibility click acts no more. */
  readonly lifted: () => void;
  /**
   * Whether a click is a touch's or pen's, or the compatibility click of a lift that acted, which
   * the surface skips. Each click ends the lift.
   */
  readonly skips: (event: MouseEvent) => boolean;
  /** Whether a mouse press is moving focus now. */
  readonly focusing: () => boolean;
  readonly dispose: () => void;
};

/**
 * Creates a surface's tap lift.
 *
 * @returns The tap lift.
 */
export const createTapLift = (): TapLift => {
  let lifted = false;
  let focusing = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    mouseDown: () => {
      focusing = true;
      clearTimeout(timer);
      timer = setTimeout(() => {
        focusing = false;
      }, 0);
    },
    pointerDown: () => {
      lifted = false;
      focusing = false;
    },
    lifted: () => {
      lifted = true;
    },
    skips: (event) => {
      // A tap's click is a PointerEvent whose type names the touch or pen; a mouse's names the mouse.
      const touch = "pointerType" in event && event.pointerType !== "mouse";
      const skip = event.detail > 0 && (touch || lifted);
      lifted = false;
      return skip;
    },
    focusing: () => focusing,
    dispose: () => clearTimeout(timer),
  };
};

/** What focus entering or leaving the surface tells its core. */
type FocusReports = {
  /** Focus entered, from outside the surface or from one of its options. */
  readonly focused: (within: boolean) => void;
  /** Focus left the surface, during a press or not. */
  readonly blurred: (tapped: boolean) => void;
};

/**
 * Listens to focus entering and leaving the surface. Focus that a press moves in shows no keyboard
 * option, and focus that leaves during a press keeps the pointer's point.
 *
 * @param surface - The surface.
 * @param pressing - Whether a press is under way.
 * @param reports - Sends the core's messages.
 * @param signal - Ends the listening.
 */
export const listenFocus = (
  surface: HTMLElement,
  pressing: () => boolean,
  reports: FocusReports,
  signal: AbortSignal
): void => {
  const within = (event: FocusEvent) => isNode(event.relatedTarget) && surface.contains(event.relatedTarget);
  surface.addEventListener(
    "focusin",
    (event) => {
      if (within(event)) reports.focused(true);
      else if (!pressing()) reports.focused(false);
    },
    { signal }
  );
  surface.addEventListener(
    "focusout",
    (event) => {
      if (within(event) || (isElement(event.target) && hasFocus(event.target))) return;
      reports.blurred(pressing());
    },
    { signal }
  );
};

/**
 * Listens to the pointer leaving the figure's own popup, for the surface under it or for the page
 * outside the chart. Each family decides what a leave gives up.
 *
 * @param figure - The chart's figure, whose popup draws inside it.
 * @param surface - The surface.
 * @param popupOf - The figure's own popup an event target sits in, or null.
 * @param onLeave - Runs on each leave, told where the pointer went.
 * @param signal - Ends the listening.
 */
export const listenPopupOut = (
  figure: HTMLElement | null,
  surface: Element,
  popupOf: (target: EventTarget | null) => Element | null,
  onLeave: (into: "surface" | "page") => void,
  signal: AbortSignal
): void => {
  figure?.addEventListener(
    "pointerout",
    (event) => {
      const popup = popupOf(event.target);
      if (popup === null || popupOf(event.relatedTarget) === popup) return;
      onLeave(isNode(event.relatedTarget) && surface.contains(event.relatedTarget) ? "surface" : "page");
    },
    { signal }
  );
};

/**
 * Listens to a press on the figure's own pinned popup, which counts as the chart's own: it moves
 * focus off the option and must not let go of the pin.
 *
 * @param figure - The chart's figure, whose popup draws inside it.
 * @param popupOf - The figure's own popup an event target sits in, or null.
 * @param pinned - Whether the tooltip is pinned.
 * @param tap - The surface's tap lift.
 * @param signal - Ends the listening.
 */
export const listenPopupPress = (
  figure: HTMLElement | null,
  popupOf: (target: EventTarget | null) => Element | null,
  pinned: () => boolean,
  tap: Pick<TapLift, "mouseDown">,
  signal: AbortSignal
): void => {
  figure?.addEventListener(
    "mousedown",
    (event) => {
      if (pinned() && popupOf(event.target) !== null) tap.mouseDown();
    },
    { capture: true, signal }
  );
};

/**
 * The surface's option with the given number, or null while the surface does not hold it.
 *
 * @param surface - The surface.
 * @param chart - The chart's id, which names its options.
 * @param option - The option's number.
 * @returns The option's element, or null.
 */
export const optionElement = (surface: Element, chart: string, option: number): HTMLElement | null => {
  const found = surface.querySelector(`[id="${CSS.escape(`${chart}-option-${String(option)}`)}"]`);
  return isHTMLElement(found) ? found : null;
};

/**
 * Moves focus to the option a keyboard step mounted, once the render that mounts it lands.
 *
 * @param surface - The surface.
 * @param chart - The chart's id, which names its options.
 * @param focus - The option the step mounted, or null.
 * @param last - The option the last render named.
 */
export const focusOption = (
  surface: Element,
  chart: string,
  focus: number | null,
  last: number | null
): void => {
  if (focus === null || focus === last) return;
  optionElement(surface, chart, focus)?.focus({ preventScroll: true });
};
