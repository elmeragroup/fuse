// ActiveValue and ActiveValueLine, as `DrawPlot` places them: each follows the active slot, joins
// the bar or the point it marks, and crossfades with the path it sits on, React Fuse's
// `useChartFollower` over `useAttachedMark`.
import { pointAxes } from "@elmeragroup/fuse-core/components/chart/chart-attached";
import type { ChartUpdate } from "@elmeragroup/fuse-core/components/chart/chart-commit";
import { fallbackSlot } from "@elmeragroup/fuse-core/components/chart/chart-series-table";
import type { ChartFallback } from "@elmeragroup/fuse-core/components/chart/chart-types";
import { barTip } from "@elmeragroup/fuse-core/components/chart/layout/bar-geometry";
import { centerOf } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { seriesOf } from "@elmeragroup/fuse-core/components/chart/layout/series-of";
import {
  cellAt,
  drawValue,
  drawValueLine,
  joinValue,
  PILL_COPY,
} from "@elmeragroup/fuse-core/dom/chart/chart-active-value";
import type { FollowerLook } from "@elmeragroup/fuse-core/dom/chart/chart-active-value";
import { noteShownText } from "@elmeragroup/fuse-core/dom/chart/chart-attach";
import type { AttachedShown } from "@elmeragroup/fuse-core/dom/chart/chart-attach";
import { writeAttribute } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import type { ActiveSlot, Follower, FollowerCause } from "@elmeragroup/fuse-core/dom/chart/chart-followers";
import { partSelector } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

import type { Attacher } from "./chart-draw-attach";
import type { DrawContext, MarkDrawer } from "./chart-draw-context";
import { outgoingOf } from "./chart-draw-points";
import {
  describedElements,
  FOLLOWER_ID,
  followerId,
  KEY,
  MARKER_AT,
  OWNER,
  PART,
  ROOT_OWNER,
} from "./chart-parts";
import { frameOf } from "./chart-place";

/** The value followers' parts. */
type ValuePart = "active-value" | "active-value-line";

/** What one value follower keeps between paints. */
type Value = {
  readonly id: string;
  readonly part: ValuePart;
  readonly owner: string;
  readonly key: string;
  readonly follower: Follower;
  remove: () => void;
  readonly shown: { current: AttachedShown<FollowerLook> | null };
  look: FollowerLook;
};

const FALLBACKS: readonly ChartFallback[] = ["first", "last", "min", "max", "now"];

/**
 * Creates the value followers' drawer.
 *
 * @param context - The frame's runtime.
 * @param attacher - The frame's attacher.
 * @returns The drawer, with `sync`, which follows the value parts the view draws.
 */
export const createValueDrawer = (context: DrawContext, attacher: Attacher) => {
  const { figure, followers, state, commit } = context;
  const values = new Map<string, Value>();
  const resolve = (value: Value) => () => {
    const found = describedElements(figure).find((element) => element.getAttribute(FOLLOWER_ID) === value.id);
    return isHTMLElement(found) ? found : null;
  };

  const paint = (value: Value, active: ActiveSlot, cause: FollowerCause) => {
    const node = resolve(value)();
    const { derived, plots } = state();
    const { model } = derived;
    const frame = frameOf(derived, plots, value.owner);
    if (value.look.frame !== frame) value.look = { frame };
    const series = seriesOf(model, value.key);
    const window = model.window;
    const attach = attacher.context();
    const base = {
      id: value.id,
      owner: value.owner,
      resolve: resolve(value),
      outgoing: () => outgoingOf(figure, value.id),
      look: value.look,
      point: false,
      shown: value.shown,
    };
    if (value.part === "active-value") {
      const fallback = FALLBACKS.find((name) => name === node?.getAttribute(MARKER_AT)) ?? "last";
      const shown = active?.slot ?? fallbackSlot(derived.text, value.key, fallback);
      const center =
        frame === null || window === null || shown === null ? 0 : centerOf(frame, shown - window.first);
      // The value joins what draws its slot, so a step onto a bar mid-update draws at that bar's tip.
      const cell = cellAt(model, value.key, shown);
      const tip = frame === null || cell === null ? 0 : barTip(frame, cell);
      // The value crossfades with the path it sits on, its old text included.
      attacher.attach(
        {
          ...base,
          axes: frame === null ? [] : pointAxes(frame.orientation),
          draw: drawValue,
          copy: {},
        },
        cause,
        joinValue(attach, series, shown, (point) => point, [center, tip]),
        frame === null || window === null || shown === null || cell === null ? null : [center, tip]
      );
      return;
    }
    const cell = active === null ? null : cellAt(model, value.key, active.slot);
    const tip = frame === null || cell === null ? 0 : barTip(frame, cell);
    const shows = node !== null && cell !== null && frame !== null;
    // The line shows only while the series draws a value at the active slot.
    if (node !== null) writeAttribute(node, "data-value", shows ? "" : null);
    // The pill's text before an update, which the line's crossfade fades out.
    const pill = node?.querySelector(partSelector("value-label")) ?? null;
    const update = commit()?.update;
    if (pill !== null && update !== undefined) noteShownText(pill, pill.textContent, update);
    // The line and its pill crossfade with the path they sit on, the pill's old text included.
    attacher.attach(
      {
        ...base,
        axes: [derived.orientation === "vertical" ? "y" : "x"],
        draw: drawValueLine,
        copy: PILL_COPY,
      },
      cause,
      joinValue(attach, series, active?.slot ?? null, (point) => [point[1] ?? 0], [0, tip]),
      shows ? [tip] : null
    );
  };

  const drop = (value: Value) => {
    value.remove();
    values.delete(value.id);
    context.forget(value.id);
  };

  /** Follows each value part the view draws, and paints a new one at the active slot at once. */
  const sync = (active: ActiveSlot, described: readonly Element[]) => {
    const keep = new Set<string>();
    for (const element of described) {
      const part = element.getAttribute(PART);
      if (part !== "active-value" && part !== "active-value-line") continue;
      const owner = element.getAttribute(OWNER) ?? ROOT_OWNER;
      const key = element.getAttribute(KEY) ?? "";
      const id = element.getAttribute(FOLLOWER_ID) ?? followerId(part, owner, key, 0);
      keep.add(id);
      if (values.has(id)) continue;
      const value: Value = {
        id,
        part,
        owner,
        key,
        follower: { paint: () => undefined, stale: false },
        remove: () => undefined,
        shown: { current: null },
        look: { frame: null },
      };
      value.follower.paint = (next, cause) => {
        paint(value, next, cause);
      };
      value.remove = followers.add(value.follower);
      values.set(id, value);
      paint(value, active, "commit");
    }
    for (const value of [...values.values()]) {
      if (!keep.has(value.id)) drop(value);
    }
  };

  const drawer: MarkDrawer = {
    /** Keeps each value it follows through a commit's placement, since its followers place it. */
    place: (_update: ChartUpdate, placed: Set<string>) => {
      for (const id of values.keys()) placed.add(id);
    },
    dispose: () => {
      for (const value of [...values.values()]) drop(value);
    },
  };
  return { ...drawer, sync };
};
