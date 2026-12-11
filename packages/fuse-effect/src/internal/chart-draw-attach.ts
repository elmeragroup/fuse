// How `DrawPlot` places a mark attached to a series, as React Fuse's `useAttachedMark` does: it joins
// what it sits on, crossfades with the path it follows, and keeps a copy of how it last showed.
import type { MarkValues, Placement, ValueAxis } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import { commitOf, placementOf } from "@elmeragroup/fuse-core/components/chart/chart-motion-mark";
import type { DrawnCommit } from "@elmeragroup/fuse-core/components/chart/chart-motion-mark";
import { slotIds } from "@elmeragroup/fuse-core/components/chart/layout/slot-keys";
import { attachedPlacement, placeAttached, sameKind } from "@elmeragroup/fuse-core/dom/chart/chart-attach";
import type {
  AttachContext,
  AttachedCopy,
  AttachedShown,
  FollowerJoin,
} from "@elmeragroup/fuse-core/dom/chart/chart-attach";
import type { FollowerCause } from "@elmeragroup/fuse-core/dom/chart/chart-followers";

import type { DrawContext } from "./chart-draw-context";
import { frameOf, plotOf } from "./chart-place";

/** One attached mark's placement at a paint. */
export type AttachInput<T extends Element, L> = {
  /** The mark's id in the loop. */
  readonly id: string;
  /** The layout it draws in: `ROOT_OWNER` or a Panel's `panelOwner`. */
  readonly owner: string;
  /** Finds the mark's live node. */
  readonly resolve: () => T | null;
  /** The empty element beside the live node that the old drawing fades out in. */
  readonly outgoing: () => Element | null;
  readonly look: L;
  readonly axes: readonly ValueAxis[];
  /** The mark's writer. */
  readonly draw: (node: T, look: L, values: MarkValues) => void;
  /** Whether it is a point mark, which never tweens on a route of its own. */
  readonly point: boolean;
  readonly copy: AttachedCopy;
  /** How the mark last showed at a commit, which its drawer keeps for the next crossfade. */
  readonly shown: { current: AttachedShown<L> | null };
};

/** The attacher of one frame's runtime. */
export type Attacher = {
  /** What attaching reads from the chart, as of the draw in progress. */
  readonly context: () => AttachContext;
  /**
   * Places an attached mark for a paint. It asks the commit classifier first, so the classifier sees
   * every commit, then places the target through what the mark joins, or stops for a null target.
   */
  readonly attach: <T extends Element, L>(
    input: AttachInput<T, L>,
    cause: FollowerCause,
    join: FollowerJoin | undefined,
    target: MarkValues | null
  ) => void;
  readonly forget: (id: string) => void;
};

/**
 * Creates the attacher of one frame's runtime.
 *
 * @param context - The frame's runtime.
 * @returns The attacher.
 */
export const createAttacher = (context: DrawContext): Attacher => {
  const { motion, paths, state, commit, ownerToken, writer } = context;
  // The commit each mark drew last, which its commit classifier compares the next with.
  const drawnCommits = new Map<string, DrawnCommit>();
  const attachContext = (): AttachContext => {
    const { derived, parts } = state();
    return {
      model: derived.model,
      update: commit()?.update ?? { keys: slotIds(derived.model.domain) },
      paths,
      motion,
      orientation: derived.orientation,
      drawsBar: (key) => parts.bars.some((bar) => bar.key === key),
    };
  };
  const attach = <T extends Element, L>(
    input: AttachInput<T, L>,
    cause: FollowerCause,
    join: FollowerJoin | undefined,
    target: MarkValues | null
  ) => {
    const { id, owner, look } = input;
    const { derived, plots } = state();
    const frame = frameOf(derived, plots, owner);
    const update = commit()?.update;
    // The classifier sees every commit, whichever placement the mark takes.
    let asked: Placement = { kind: "snap" };
    if (update !== undefined && frame !== null) {
      const next: DrawnCommit = { update, plot: plotOf(plots, owner), frame, space: frame.orientation };
      const decided = commitOf(drawnCommits.get(id) ?? null, next);
      drawnCommits.set(id, next);
      if (cause === "commit") asked = placementOf(decided);
    }
    if (join !== undefined) asked = { kind: "join", leads: join.leads };
    if (target === null || update === undefined) return;
    const live = input.resolve();
    const write = writer(id, input.resolve, input.draw, () => look);
    placeAttached({
      motion,
      cause,
      join,
      placement: input.point ? attachedPlacement(asked, join) : asked,
      place: (placement) => {
        motion.place(id, [...target], write, placement, { axes: [...input.axes], owner: ownerToken(owner) });
      },
      node: live,
      outgoing: input.outgoing(),
      before: motion.drawn(id),
      look,
      shown: input.shown,
      draw: (drawing, old, values) => {
        if (sameKind(drawing, live)) input.draw(drawing, old, values);
      },
      copy: input.copy,
      update,
    });
  };
  return { context: attachContext, attach, forget: (id) => drawnCommits.delete(id) };
};
