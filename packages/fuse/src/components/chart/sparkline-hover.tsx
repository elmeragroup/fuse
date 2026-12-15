"use client";

import { useLayoutEffect, useState } from "react";
import type { PointerEvent, ReactElement } from "react";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";

import {
  createSparklineGlider,
  SPARKLINE_HOVER_BOUNDARY,
} from "@elmeragroup/fuse-core/dom/chart/sparkline-glider";
import type { SparklineGlider } from "@elmeragroup/fuse-core/dom/chart/sparkline-glider";

import { useReducedMotion } from "../../hooks/use-reduced-motion";

/**
 * Props for `SparklineHover`. It renders a `div` by default, and `render` puts its behavior on
 * another element, such as the tile that holds the Sparklines.
 *
 * @public
 */
export type SparklineHoverProps = useRender.ComponentProps<"div"> & {
  /**
   * One or more `Sparkline`s, whose hover marks glide on a spring once the wrapper hydrates. A
   * server component can render the wrapper around server-rendered Sparklines, and the data stays
   * on the server. Before it hydrates, or with no script, the Sparklines keep their CSS hover. A
   * step to another value glides the crosshair, the dot and the band that re-strokes a line or an
   * area, and a hovered bar lifts at once. Under reduced motion the marks move at once. A Sparkline
   * inside nested wrappers follows the nearest one, and the wrapper leaves a Sparkline with
   * `data-hover="none"` alone. Pass `render` to put the behavior on another element, such as the
   * tile that holds the Sparklines.
   */
  children?: useRender.ComponentProps<"div">["children"];
};

/** What a wrapper does with its element and its Sparklines' pointer events. */
type Glider = {
  readonly move: (event: PointerEvent) => void;
  readonly over: (event: PointerEvent, motion: "glide" | "snap") => void;
  readonly out: (event: PointerEvent) => void;
  /**
   * The wrapper element's ref, stable for the glider's life. Attaching an element takes over the
   * Sparklines it owns through core's glider. A ref callback runs in the commit's layout phase, so
   * the takeover lands before the commit paints, whichever component's state replaced the element.
   * Its cleanup lets go a microtask later, unless the same element attaches again first, as it does
   * when a consumer's inline ref changes the merged ref each render, so a running glide survives
   * that. Another element lets go of the old one at once.
   */
  readonly ref: (root: Element | null) => (() => void) | undefined;
  readonly snapAll: () => void;
};

/**
 * Creates a wrapper's glider over core's, which writes to the page, never to React.
 *
 * @returns The glider.
 */
function createGlider(): Glider {
  const glider: SparklineGlider = createSparklineGlider();
  // The element connected now, and the one whose cleanup waits a microtask to let go.
  let connection: { readonly root: Element; readonly disconnect: () => void } | null = null;
  let leaving: Element | null = null;
  return {
    move: glider.move,
    over(event, motion) {
      glider.over(event.currentTarget, event.target, motion);
    },
    out(event) {
      glider.out(event.currentTarget, event.target, event.relatedTarget);
    },
    snapAll: glider.snapAll,
    ref(root) {
      if (root === null) return undefined;
      if (leaving === root) leaving = null;
      if (connection?.root !== root) {
        connection?.disconnect();
        connection = { root, disconnect: glider.connect(root) };
      }
      return () => {
        leaving = root;
        queueMicrotask(() => {
          if (leaving !== root) return;
          leaving = null;
          if (connection?.root !== root) return;
          connection.disconnect();
          connection = null;
        });
      };
    },
  };
}

/**
 * Wraps one or more `Sparkline`s and, once it hydrates, moves their hover marks on a spring. A
 * server component may render it around server-rendered Sparklines: it reads each value's place from
 * their markup, so the data stays on the server, and before it hydrates, or with no script, the
 * Sparklines keep their own CSS hover, which cross-fades from value to value.
 *
 * Hydrated, the pointer over a value shows one dashed crosshair, one dot and, on a line or an area,
 * one band that re-strokes the line around the value, and a step to another value glides them
 * there on the crosshair's follow spring, which quickens with the pointer as a chart's does, from
 * wherever they show mid-glide. A bar's lift moves at once. They move at once under reduced motion,
 * and the first value the pointer reaches places them with no glide, as does a pointer that rests on
 * a value as the wrapper hydrates. New data places them at once on the value hovered then, and they
 * glide in shares of the box, so a new size keeps them on it. Like the Sparkline's own hover, the
 * marks show only on a device that hovers, and add nothing to the accessible name and no tab stop.
 * A pointer move writes the marks' place and starts their glides, and renders nothing in React. A
 * Sparkline inside nested wrappers follows the nearest one, and keeps its CSS hover until that one
 * hydrates. A Sparkline with `data-hover="none"` has no hover to move, and the wrapper leaves it be.
 *
 * @public
 */
export function SparklineHover({ render, ref, ...props }: SparklineHoverProps): ReactElement {
  const reduced = useReducedMotion();
  const [glider] = useState(createGlider);
  useLayoutEffect(() => {
    if (reduced) glider.snapAll();
  }, [glider, reduced]);
  // The server and hydration render nothing the glide adds, so the CSS hover holds until the
  // stable `glider.ref` takes each Sparkline over in the client commit that attaches the element.
  return useRender({
    defaultTagName: "div",
    ref: ref === undefined ? glider.ref : [ref, glider.ref],
    props: {
      "data-slot": "sparkline-hover",
      ...mergeProps<"div">(
        {
          onPointerMove: glider.move,
          onPointerOver: (event: PointerEvent) => {
            glider.over(event, reduced ? "snap" : "glide");
          },
          onPointerOut: glider.out,
        },
        props
      ),
      [SPARKLINE_HOVER_BOUNDARY]: "",
    },
    render,
  });
}

Object.assign(SparklineHover, { displayName: "SparklineHover" });
