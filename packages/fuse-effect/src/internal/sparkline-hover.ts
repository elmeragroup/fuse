/**
 * Fuse's SparklineHover for Effect UI: a wrapper that glides the hover marks of the Sparklines in
 * it on a spring, once it mounts.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module. A headless component of Fuse's own whose one part takes the
 *   consumer's element, and whose mount runs core's glider, which React Fuse's runs too. It reads
 *   each value's place from the Sparklines' markup, so the data stays wherever the Sparklines were
 *   drawn, and before it mounts, or with no script, the Sparklines keep their CSS hover.
 * - Parts: the element takes `data-slot="sparkline-hover"` when it has no slot of its own, and the
 *   private `data-sparkline-hover` boundary, as React Fuse's does.
 * - Motion: a step to another value glides the crosshair, the dot and the band that re-strokes a
 *   line or an area on the crosshair's follow spring, which quickens with the pointer, from wherever
 *   they show mid-glide. A hovered bar lifts at once. The first value the pointer reaches places
 *   them with no glide, as does a pointer resting on a value as the wrapper mounts, and new data
 *   places them at once on the value hovered then. They move at once under reduced motion.
 * - Nesting: a Sparkline inside nested wrappers follows the nearest one, and keeps its CSS hover
 *   until that one mounts. A Sparkline with `hover: "none"` has no hover to move.
 *
 * **Decided differences from React Fuse**
 *
 * - The wrapper takes the consumer's element, with the Sparklines as its children, where React
 *   Fuse renders a `div` around its children or puts its behavior on a `render` element.
 *
 * @module
 */
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";

import {
  createSparklineGlider,
  SPARKLINE_HOVER_BOUNDARY,
} from "@elmeragroup/fuse-core/dom/chart/sparkline-glider";
import { isPointerEvent } from "@elmeragroup/fuse-core/dom/dom-node";

import { elementMount } from "./element-mount";
import { attributed, builderAttribute } from "./styled";
import type { TagBuilder } from "./styled";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/**
 * Takes over the Sparklines its host owns while the host is in the page, and glides their marks
 * from the host's own pointer events, whose `relatedTarget` tells a step from a leave.
 */
const GlideSparklines = elementMount("Fuse.SparklineHover.Glide", (host) => {
  const glider = createSparklineGlider();
  const reduced = host.ownerDocument.defaultView?.matchMedia(REDUCED_MOTION) ?? null;
  const move = (event: Event) => {
    if (isPointerEvent(event, host)) glider.move(event);
  };
  const over = (event: Event) => {
    glider.over(host, event.target, reduced?.matches === true ? "snap" : "glide");
  };
  const out = (event: Event) => {
    if (isPointerEvent(event, host)) glider.out(host, event.target, event.relatedTarget);
  };
  // Reduced motion ends every running glide at once.
  const snap = () => {
    if (reduced?.matches === true) glider.snapAll();
  };
  host.addEventListener("pointermove", move);
  host.addEventListener("pointerover", over);
  host.addEventListener("pointerout", out);
  reduced?.addEventListener("change", snap);
  const disconnect = glider.connect(host);
  return () => {
    disconnect();
    host.removeEventListener("pointermove", move);
    host.removeEventListener("pointerover", over);
    host.removeEventListener("pointerout", out);
    reduced?.removeEventListener("change", snap);
  };
});

/** The wrapper's core, whose root part adds the glide mount in a layer of its own. */
const SparklineHoverCore = Html.component({
  name: "FuseSparklineHover",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  parts: (p) => ({ root: p.part((b) => b.onMount(GlideSparklines())) }),
});

/** SparklineHover's options. */
export type SparklineHoverOptions<Msg, R, T extends keyof HTMLElementTagNameMap = "div"> = {
  /** The wrapper's key, unique among the SparklineHovers in the same view. One in a view needs none. */
  readonly key?: string | undefined;
  /**
   * The element around one or more Sparklines, with them as its children, such as the tile that
   * holds them. Any HTML element serves, such as `h.div` or `h.section`. Once the wrapper mounts, their hover marks glide on a spring. A Sparkline with
   * `hover: "none"` is left alone.
   */
  readonly element: TagBuilder<Msg, R, T>;
};

/**
 * Wraps one or more Sparklines and, once it mounts, moves their hover marks on a spring. It reads
 * each value's place from their markup, and before it mounts, or with no script, the Sparklines
 * keep their own CSS hover, which crossfades from value to value.
 *
 * Mounted, the pointer over a value shows one dashed crosshair, one dot and, on a line or an area,
 * one band that re-strokes the line around the value, and a step to another value glides them there
 * on the crosshair's follow spring, which quickens with the pointer as a chart's does. A bar's lift
 * moves at once. They move at once under reduced motion. Like the Sparkline's own hover, the marks
 * show only on a device that hovers, and add nothing to the accessible name and no tab stop. A
 * pointer move writes the marks' place and starts their glides, and renders nothing.
 *
 * @param h - The view helper.
 * @param options - The wrapper's key and the element around the Sparklines.
 * @returns The wrapper.
 */
export const SparklineHover = <Msg, R = never, T extends keyof HTMLElementTagNameMap = "div">(
  h: Html.H<Msg>,
  options: SparklineHoverOptions<Msg, R, T>
) =>
  SparklineHoverCore(h, {
    key: options.key,
    view: (hover) =>
      hover.root(
        attributed(
          options.element,
          // A slot the consumer's element writes stays, as a `render` element's does in React Fuse.
          builderAttribute(options.element, "data-slot") === undefined
            ? { "data-slot": "sparkline-hover", [SPARKLINE_HOVER_BOUNDARY]: "" }
            : { [SPARKLINE_HOVER_BOUNDARY]: "" }
        )
      ),
  });
