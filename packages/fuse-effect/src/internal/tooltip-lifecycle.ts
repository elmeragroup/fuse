// What every chart tooltip's runtime shares with the cartesian one: the popup it holds, with its
// entrance and exit as Base UI marks them, and the in-view gate that holds a default point's popup
// shut until the surface shows.
import type { MotionHost } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import { writeAttribute } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import { partSelector } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import { watchSurfaceInView } from "@elmeragroup/fuse-core/dom/chart/chart-surface-in-view";
import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

/** A popup's entrance and exit in one chart. */
type PopupLifecycle = {
  /** Runs the popup's entrance when it opens and its exit when it closes. */
  readonly transition: (popup: HTMLElement) => void;
  /** Forgets whether a popup showed and any fade it ran, as a new popup node starts closed. */
  readonly reset: () => void;
  readonly dispose: () => void;
};

/**
 * Creates a popup's entrance and exit, which mark it `data-starting-style` for one frame as it opens
 * and `data-ending-style` as it closes, as Base UI marks them, and report the exit's end.
 *
 * @param frames - The document's frames.
 * @param closed - Reports that the closing popup's fade ended.
 * @returns The lifecycle.
 */
const createPopupLifecycle = (
  frames: Pick<MotionHost, "requestFrame" | "cancelFrame">,
  closed: () => void
): PopupLifecycle => {
  let shown = false;
  let starting = 0;
  let ending: object | null = null;
  return {
    reset: () => {
      shown = false;
      ending = null;
    },
    transition: (popup) => {
      const open = popup.hasAttribute("data-open");
      if (open === shown) return;
      shown = open;
      frames.cancelFrame(starting);
      if (open) {
        ending = null;
        writeAttribute(popup, "data-ending-style", null);
        writeAttribute(popup, "data-starting-style", "");
        starting = frames.requestFrame(() => writeAttribute(popup, "data-starting-style", null));
        return;
      }
      writeAttribute(popup, "data-starting-style", null);
      writeAttribute(popup, "data-ending-style", "");
      const own = {};
      ending = own;
      // The fade starts on the next style change, so its animations are read a frame later.
      starting = frames.requestFrame(() => {
        void Promise.allSettled(popup.getAnimations().map((animation) => animation.finished)).then(() => {
          if (ending === own) closed();
        });
      });
    },
    dispose: () => {
      frames.cancelFrame(starting);
      // A fade that ends after the chart leaves reports nothing.
      ending = null;
    },
  };
};

/** The positioner and popup a chart's tooltip holds, with the watches that holding started. */
export type HeldPopup = {
  readonly positioner: HTMLElement;
  readonly popup: HTMLElement;
  readonly stop: () => void;
};

/** The popup one chart's tooltip holds while the view draws it. */
export type PopupHost<H extends HeldPopup> = {
  /**
   * Holds the popup inside the positioner the last draw shows, and drops the one it held when the
   * view draws another node or none. With none, or with a new node that is already closed, no fade
   * is left to end, so a point the closing popup still holds is reported closed.
   *
   * @param positioner - The chart's own positioner, or null while the view draws none.
   * @param holding - Whether a closing popup still holds its point.
   * @returns Whether the held node changed.
   */
  readonly bind: (positioner: HTMLElement | null, holding: boolean) => boolean;
  /** The node the host holds, or null while the view draws none. */
  readonly held: () => H | null;
  /** Runs the held popup's entrance when it opens and its exit when it closes. */
  readonly transition: () => void;
  readonly dispose: () => void;
};

/**
 * Creates the popup host for one chart's tooltip, which each family's placement binds after a draw.
 *
 * @param frames - The document's frames.
 * @param closed - Reports that the closing popup's fade ended.
 * @param grab - Starts a family's watches on a new positioner and its popup.
 * @returns The host.
 */
export const createPopupHost = <H extends HeldPopup>(
  frames: Pick<MotionHost, "requestFrame" | "cancelFrame">,
  closed: () => void,
  grab: (positioner: HTMLElement, popup: HTMLElement) => H
): PopupHost<H> => {
  const lifecycle = createPopupLifecycle(frames, closed);
  let held: H | null = null;
  return {
    bind: (positioner, holding) => {
      const popup = positioner?.querySelector(partSelector("tooltip")) ?? null;
      const swapped =
        held === null ? positioner !== null : positioner !== held.positioner || popup !== held.popup;
      if (swapped) {
        held?.stop();
        held = positioner === null || !isHTMLElement(popup) ? null : grab(positioner, popup);
        lifecycle.reset();
      }
      if (holding && (held === null || (swapped && !held.popup.hasAttribute("data-open")))) closed();
      return swapped;
    },
    held: () => held,
    transition: () => {
      if (held !== null) lifecycle.transition(held.popup);
    },
    dispose: () => {
      lifecycle.dispose();
      held?.stop();
      held = null;
    },
  };
};

/** The in-view gate's watch on one chart's surface. */
export type ViewGate = {
  /** Watches the surface while the gate applies, and stops once a reader takes over. */
  readonly sync: (holds: "none" | "shut" | "open", chart: string) => void;
  readonly dispose: () => void;
};

/**
 * Creates the in-view gate's watch, which reports whether the chart's surface is in view while a
 * default point's popup waits on it.
 *
 * @param figure - The chart's figure.
 * @param saw - Reports that the surface came into view or left it.
 * @returns The gate.
 */
export const createViewGate = (figure: HTMLElement, saw: (seen: boolean) => void): ViewGate => {
  let unwatch: (() => void) | null = null;
  return {
    sync: (holds, chart) => {
      if (holds === "none") {
        unwatch?.();
        unwatch = null;
      } else unwatch ??= watchSurfaceInView(figure, chart, saw);
    },
    dispose: () => {
      unwatch?.();
      unwatch = null;
    },
  };
};
