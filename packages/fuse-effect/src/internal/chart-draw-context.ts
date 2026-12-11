// What `DrawPlot`'s runtime hands each mark drawer: its args, its loop and registries, and the
// mark memory every drawer writes through.
import * as Schema from "effect/Schema";

import type { ChartCommit, ChartUpdate } from "@elmeragroup/fuse-core/components/chart/chart-commit";
import type {
  ChartMotion,
  FrameOwner,
  MarkValues,
} from "@elmeragroup/fuse-core/components/chart/chart-motion";
import type { DrawnCommit } from "@elmeragroup/fuse-core/components/chart/chart-motion-mark";
import type { ChartPaths } from "@elmeragroup/fuse-core/components/chart/chart-paths";
import { writeAttribute } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import type { ChartFollowers } from "@elmeragroup/fuse-core/dom/chart/chart-followers";
import { partSelector } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import { stepSpring } from "@elmeragroup/fuse-core/dom/chart/chart-spring";
import type { StackSeat } from "@elmeragroup/fuse-core/dom/chart/chart-stack-floors";

import type { ChartCoreMessage } from "./chart-model";
import { ActiveSource, DerivedSchema, PartsSchema } from "./chart-model";
import { PlotsSchema } from "./chart-mount-args";
import { describedElements, KEY, OWNER, PART } from "./chart-parts";

export const DrawArgs = Schema.Struct({
  /** The chart's own id, which names its paint servers. */
  chart: Schema.String,
  derived: DerivedSchema,
  parts: PartsSchema,
  plots: PlotsSchema,
  /** The width each Line strokes its path in, as the view drew it. */
  strokes: Schema.Record(Schema.String, Schema.Finite),
  /** Whether the entrance waits, as the view drew the marks. */
  phase: Schema.Literals(["waiting", "started"]),
  /** Whether the user asked for reduced motion, as the model last heard. */
  reduced: Schema.Boolean,
  /** The active slot, its nearest or focused series and what moved it. */
  active: Schema.NullOr(Schema.Finite),
  near: Schema.NullOr(Schema.Finite),
  source: Schema.NullOr(ActiveSource),
  pinned: Schema.Boolean,
  /** The selected series' index, or null. */
  selected: Schema.NullOr(Schema.Finite),
  /** The pointer's type and speed when it last moved the active slot. */
  pointer: Schema.NullOr(Schema.Struct({ speed: Schema.Finite, type: Schema.String })),
  /** The series a legend entry under the pointer highlights, by index, or null. */
  highlight: Schema.NullOr(Schema.Finite),
  /** Whether a closing tooltip still holds the point it showed, which its fade ends. */
  tooltipHeld: Schema.Boolean,
  /** How the in-view gate holds a default point's tooltip, which watches the surface unless `"none"`. */
  inViewGate: Schema.Literals(["none", "shut", "open"]),
});

export type DrawState = typeof DrawArgs.Type;

/** What one drawn mark remembers between writes. */
export type MarkMemory = {
  /** The commit it drew last. */
  drawn: DrawnCommit | null;
  /** The node it wrote last, found again when the view replaced it. */
  node: Element | null;
  /** What it wrote last, so a write of the same numbers onto the same node is skipped. */
  readonly values: number[];
  look: unknown;
  /** Its stack seat, which it gives up when it leaves. */
  seat: StackSeat | null;
};

/** The runtime one frame's drawers share. */
export type DrawContext = {
  readonly figure: HTMLElement;
  readonly motion: ChartMotion;
  readonly followers: ChartFollowers;
  readonly paths: ChartPaths;
  readonly send: (message: ChartCoreMessage) => void;
  /** The args of the draw in progress. */
  readonly state: () => DrawState;
  /** The commit the draw in progress recorded, or null before the first. */
  readonly commit: () => ChartCommit | null;
  /** The frame owner of a plot, Root's or a Panel's, by its owner name. */
  readonly ownerToken: (owner: string) => FrameOwner;
  /** A mark's memory, made on first use. */
  readonly memory: (id: string) => MarkMemory;
  /** Writes a mark through its writer, skipping a write of the same numbers in the same look. */
  readonly writer: <N extends Element, L>(
    id: string,
    resolve: () => N | null,
    write: (node: N, look: L, values: MarkValues) => void,
    look: () => L
  ) => (values: MarkValues) => void;
  /** Forgets a mark: its loop entry, its stack seat, its memory and what its drawer keeps. */
  readonly forget: (id: string) => void;
  /** The intro each mark first drew with, which it keeps. */
  readonly intros: Map<string, "fade" | "none" | undefined>;
};

/**
 * One kind of mark's drawer: it places its marks at each commit, adding each id it placed, and
 * forgets what it keeps for a mark the runtime forgets.
 */
export type MarkDrawer = {
  readonly place: (update: ChartUpdate, placed: Set<string>) => void;
  readonly forget?: (id: string) => void;
  readonly dispose?: () => void;
};

/**
 * The spring a pointer step glides a follower on, which quickens with the pointer's speed as the
 * model last heard it.
 */
export const pointerSpring = (pointer: DrawState["pointer"]) =>
  stepSpring({
    pointer: () =>
      pointer === null ? null : { x: 0, y: 0, time: 0, type: pointer.type, speed: pointer.speed },
  });

/** The series element a part drew, found by its descriptor within the figure's own chart. */
export const seriesElement = (figure: Element, part: string, owner: string, key: string): Element | null =>
  describedElements(figure).find(
    (element) =>
      element.getAttribute(PART) === part &&
      element.getAttribute(OWNER) === owner &&
      element.getAttribute(KEY) === key
  ) ?? null;

/** Writes the intro a mark first drew with on its node and its body, as React Fuse's bar keeps it. */
export const writeIntro = (node: Element | null, intro: "fade" | "none" | undefined) => {
  if (node === null) return;
  writeAttribute(node, "data-intro", intro ?? null);
  const body = node.tagName === "polygon" ? null : node.querySelector(partSelector("bar"));
  if (body !== null) writeAttribute(body, "data-intro", intro ?? null);
};
