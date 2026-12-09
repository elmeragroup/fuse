"use client";

/**
 * Where the marks attached to a series sit, and how they join its motion. Dots, a Marker, the
 * active dot and the active value sit on the series' drawn point at a slot: a Line's or an Area's
 * vertex, or a Bar's tip. During a data update each one joins the tween of what it sits on, so it
 * draws on its vertex or its bar in every frame.
 */
import { useRef } from "react";
import type { RefCallback, RefObject } from "react";

import type { MarkValues, ValueAxis } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import type {
  MarkTuple,
  MotionWriter,
  WriterLook,
} from "@elmeragroup/fuse-core/components/chart/chart-motion-mark";
import { attachedPlacement, placeAttached, sameKind } from "@elmeragroup/fuse-core/dom/chart/chart-attach";
import type {
  AttachedCopy,
  AttachedShown,
  FollowerJoin,
} from "@elmeragroup/fuse-core/dom/chart/chart-attach";
import type { FollowerCause } from "@elmeragroup/fuse-core/dom/chart/chart-followers";

import type { ChartRootContextValue } from "./chart-context";
import { useFollowerPlacement, useMotionMark } from "./chart-motion-mark";
import type { ChartFrame } from "./chart-plot";

/** An attached mark's registration, its outgoing element, and how it places. */
export type AttachedMark<T extends Element, A extends readonly ValueAxis[], O extends Element> = {
  /** The live node's `ref`. */
  readonly ref: RefCallback<T>;
  /** The live node. */
  readonly node: () => T | null;
  /** The `ref` of the empty element beside the live one, which the old drawing fades out in. */
  readonly outgoingRef: RefObject<O | null>;
  /**
   * The numbers the loop drew last for the mark: after `attach`, where what it joins placed it, such
   * as the point a decimated line passes at its slot, or a bar's far end.
   */
  readonly drawn: () => MarkValues | null;
  /**
   * Places the mark for a paint. It asks the commit classifier first, so the classifier sees every
   * commit, then places the target through what the mark joins, or stops for a null target, as a
   * mark that hides does.
   */
  readonly attach: (
    cause: FollowerCause,
    join: FollowerJoin | undefined,
    target: MarkTuple<A> | null
  ) => void;
};

/**
 * Registers a mark that sits on a series' drawn point, as Dots, a Marker, the active dot and the
 * value followers do: its motion mark, its follower placement, the element its crossfade fades out
 * in and the copy it keeps for it.
 *
 * @param context - Root's context.
 * @param drawn - The frame the mark draws in, or null before the plot is measured.
 * @param draw - The mark's writer, bound at module scope in the mark's module.
 * @param look - The writer's look.
 * @param axes - What each of the mark's numbers measures.
 * @param options - Whether it is a point mark, which never tweens on a route of its own, and how
 *   it keeps its copy, on commit paints with a deep clone by default.
 * @returns The mark.
 */
export function useAttachedMark<
  T extends Element,
  L extends WriterLook<L>,
  const A extends readonly ValueAxis[],
  O extends Element = HTMLDivElement,
>(
  context: ChartRootContextValue,
  drawn: ChartFrame | null,
  draw: MotionWriter<T, L>,
  look: L,
  axes: A,
  options: { readonly point?: boolean; readonly copy?: AttachedCopy } = {}
): AttachedMark<T, A, O> {
  const { motion } = context;
  const mark = useMotionMark(motion, draw, look, axes);
  const placeFor = useFollowerPlacement(
    context.update,
    drawn?.plot ?? null,
    context.orientation,
    drawn?.frame ?? null
  );
  const outgoingRef = useRef<O>(null);
  const shown = useRef<AttachedShown<L> | null>(null);
  const { point = false, copy = COMMIT_COPY } = options;
  const attach = (
    cause: FollowerCause,
    joined: FollowerJoin | undefined,
    target: MarkTuple<A> | null
  ): void => {
    const asked = placeFor(cause, joined);
    if (target === null) return;
    const live = mark.node();
    placeAttached({
      motion,
      cause,
      join: joined,
      placement: point ? attachedPlacement(asked, joined) : asked,
      place: (placement) => mark.place(target, placement),
      node: live,
      outgoing: outgoingRef.current,
      before: mark.drawn(),
      look,
      shown,
      draw: (drawing, old, values) => {
        if (sameKind(drawing, live)) draw(drawing, old, values);
      },
      copy,
      update: context.update,
    });
  };
  return { ref: mark.ref, node: mark.node, outgoingRef, attach, drawn: mark.drawn };
}

/** The default copy: a deep clone, kept on commit paints. */
const COMMIT_COPY: AttachedCopy = {};
