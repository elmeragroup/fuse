// `DrawPlot`, React Fuse's Root runtime on the chart's frame: one motion loop, the commit history,
// the entrance, the Panels' span and the active state, over drawers for each kind of mark.
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Stream from "effect/Stream";
import * as HtmlSubscription from "effect/ui/html/HtmlSubscription";
import * as Mount from "effect/ui/Mount";

import {
  firstCommit,
  nextCommit,
  reportLayoutDomain,
} from "@elmeragroup/fuse-core/components/chart/chart-commit";
import type { ChartCommit, ChartUpdate } from "@elmeragroup/fuse-core/components/chart/chart-commit";
import { createChartMotion, createFrameOwner } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import type {
  ChartMotion,
  FrameOwner,
  MarkValues,
} from "@elmeragroup/fuse-core/components/chart/chart-motion";
import { createChartPaths } from "@elmeragroup/fuse-core/components/chart/chart-paths";
import { refreshParts, writeAttribute, writeStyle } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import { runEntrance } from "@elmeragroup/fuse-core/dom/chart/chart-entrance";
import { createChartFollowers, stepCause } from "@elmeragroup/fuse-core/dom/chart/chart-followers";
import type { ActiveSlot } from "@elmeragroup/fuse-core/dom/chart/chart-followers";
import { discardStackFloors, flushStackFloors } from "@elmeragroup/fuse-core/dom/chart/chart-stack-floors";
import { paintStep } from "@elmeragroup/fuse-core/dom/chart/chart-step-snap";
import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

import type { Derived } from "./chart-derive";
import { createAttacher } from "./chart-draw-attach";
import { createBarDrawer } from "./chart-draw-bars";
import { createColumnsDrawer } from "./chart-draw-columns";
import { DrawArgs } from "./chart-draw-context";
import type { DrawContext, DrawState, MarkDrawer, MarkMemory } from "./chart-draw-context";
import { createFollowerDrawer } from "./chart-draw-followers";
import { createLineDrawer } from "./chart-draw-lines";
import { createActiveDotDrawer, createPointMarksDrawer } from "./chart-draw-points";
import { createReferenceDrawer } from "./chart-draw-references";
import { createSlotLabelDrawer } from "./chart-draw-slot-label";
import { createValueDrawer } from "./chart-draw-values";
import { ChartCoreMessage } from "./chart-model";
import { motionHost } from "./chart-motion-host";
import { depthOf } from "./chart-own";
import type { BarPart, ChartParts } from "./chart-parts";
import { describedElements, PART, ROOT_OWNER } from "./chart-parts";
import type { Plots } from "./chart-place";
import { createTooltipPlacement } from "./chart-tooltip-place";
import { createWarnOnce } from "./chart-warnings";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/**
 * Runs React Fuse's Root runtime on the frame: one motion loop, the commit history, the entrance,
 * each Bar's marks, missing ticks and active overlay, the stack floors, the active state on the
 * figure and the Panels' span. The view draws every mark at rest from the same placement, and this
 * mount moves each from what it drew: a data update tweens, a range step or a relayout snaps, a
 * resize settles. It resolves each node by its marker at each write and holds none past a write.
 * Frames come from `HtmlSubscription.AnimationFrames`, which `BrowserHost` provides.
 */
export const DrawPlot = Mount.makeStream(
  "Fuse.Chart.DrawPlot",
  { args: DrawArgs, beforeCommit: true },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (node: unknown, args, changes) =>
    Stream.callback<ChartCoreMessage>((queue) =>
      Effect.gen(function* () {
        if (!isHTMLElement(node)) return;
        const frameElement = node;
        const figure = frameElement.parentElement;
        if (figure === null) return;
        const send = (message: ChartCoreMessage) => {
          Queue.offerUnsafe(queue, message);
        };
        const view = frameElement.ownerDocument.defaultView;
        const frames = yield* HtmlSubscription.AnimationFrames;
        const query = view?.matchMedia(REDUCED_MOTION) ?? null;
        const followers = createChartFollowers();
        const host = motionHost(frames);
        const motion: ChartMotion = createChartMotion(host, query?.matches ?? false, () => {
          followers.refresh();
        });
        let current: DrawState = args;
        let commit: ChartCommit | null = null;
        let barsBefore: readonly BarPart[] = [];
        let decided: ChartUpdate | null = null;
        // What the last placement drew from, so a render that changes none of it places nothing.
        let placedFrom: {
          derived: Derived;
          parts: ChartParts;
          plots: Plots;
          strokes: DrawState["strokes"];
          phase: string;
        } | null = null;
        const marks = new Map<string, MarkMemory>();
        // Each placement's token, and the token each written node last had its parts found again
        // in: the view may change a mark's children at any placement, as a variant that adds a ring.
        let placement = {};
        const refreshed = new WeakMap<Element, object>();
        const paths = createChartPaths();
        const intros = new Map<string, "fade" | "none" | undefined>();
        const owners = new Map<string, FrameOwner>();
        let phase = args.phase;
        let stopEntrance: () => void = () => undefined;
        let entrance: boolean | null = null;
        let painted: readonly [number | null, number | null, string | null] = [null, null, null];
        const tooltip = createTooltipPlacement(
          figure,
          motion,
          host,
          () => ({
            derived: current.derived,
            plots: current.plots,
            chart: current.chart,
            held: current.tooltipHeld,
            gate: current.inViewGate,
          }),
          {
            closed: () => send(ChartCoreMessage.ClosedTooltip()),
            saw: (seen) => send(ChartCoreMessage.SawSurface({ seen })),
          }
        );

        const ownerToken = (owner: string): FrameOwner => {
          const found = owners.get(owner);
          if (found !== undefined) return found;
          const made = createFrameOwner(owner === ROOT_OWNER ? "root" : "panel");
          owners.set(owner, made);
          return made;
        };
        const memory = (id: string): MarkMemory => {
          const found = marks.get(id);
          if (found !== undefined) return found;
          const made: MarkMemory = { drawn: null, node: null, values: [], look: null, seat: null };
          marks.set(id, made);
          return made;
        };
        /** Writes a mark through its writer, skipping a write of the same numbers in the same look. */
        const writer = <N extends Element, L>(
          id: string,
          resolve: () => N | null,
          write: (node: N, look: L, values: MarkValues) => void,
          look: () => L
        ) => {
          // The node this writer found last, kept while it stays connected and the mark's own, so
          // a frame of a tween writes without a query.
          let cached: N | null = null;
          return (values: MarkValues) => {
            const mark = memory(id);
            const shown = cached?.isConnected === true && mark.node === cached ? cached : resolve();
            cached = shown;
            if (shown === null) return;
            if (refreshed.get(shown) !== placement) {
              refreshed.set(shown, placement);
              refreshParts(shown);
            }
            const drawnLook = look();
            if (
              mark.node === shown &&
              mark.look === drawnLook &&
              mark.values.length === values.length &&
              mark.values.every((value, index) => value === values[index])
            )
              return;
            mark.node = shown;
            mark.look = drawnLook;
            mark.values.length = values.length;
            values.forEach((value, index) => {
              mark.values[index] = value;
            });
            write(shown, drawnLook, values);
          };
        };
        const forget = (id: string) => {
          attacher.forget(id);
          const mark = marks.get(id);
          if (mark === undefined) return;
          motion.forget(id);
          mark.seat?.floors.forget(mark.seat.mark);
          marks.delete(id);
          intros.delete(id);
          for (const drawer of drawers) drawer.forget?.(id);
        };
        const context: DrawContext = {
          figure,
          motion,
          followers,
          paths,
          send,
          state: () => current,
          commit: () => commit,
          ownerToken,
          memory,
          writer,
          forget,
          intros,
        };
        const barDrawer = createBarDrawer(context);
        const lineDrawer = createLineDrawer(context);
        // The drawers of the marks each commit places, in React Fuse's paint order.
        const followerDrawer = createFollowerDrawer(context);
        const attacher = createAttacher(context);
        const dotDrawer = createActiveDotDrawer(context, attacher, tooltip.riders);
        const valueDrawer = createValueDrawer(context, attacher);
        const slotLabelDrawer = createSlotLabelDrawer(context);
        // The point marks place after the paths they join, as React Fuse's followers run after the marks.
        const drawers: readonly MarkDrawer[] = [
          barDrawer,
          createColumnsDrawer(context),
          lineDrawer,
          createReferenceDrawer(context),
          createPointMarksDrawer(context, attacher),
          dotDrawer,
          valueDrawer,
          slotLabelDrawer,
        ];

        /** Places each Bar's marks and missing ticks and each Line at the commit's numbers, and forgets the rest. */
        const placeMarks = (update: ChartUpdate) => {
          const { parts } = current;
          const placed = new Set<string>();
          for (const drawer of drawers) drawer.place(update, placed);
          // `syncOverlays` keeps each Bar's active overlay, whose `markId` starts with its kind.
          for (const id of [...marks.keys()]) {
            if (!placed.has(id) && !id.startsWith('["bar-active",')) forget(id);
          }
          barDrawer.syncOverlays(parts.bars);
          followerDrawer.syncCrosses(parts.crosshairs);
          flushStackFloors(motion);
        };

        /** Writes the Panels' span on the frame, as React Fuse's `usePanelSpan` does. */
        const drawSpan = () => {
          const plots = Array.from(
            frameElement.querySelectorAll(`:scope > [${PART}="panel"] > [data-slot="chart-plot"]`)
          ).filter(isHTMLElement);
          const [first] = plots;
          if (first === undefined) {
            writeStyle(frameElement, "--chart-panels-top", null);
            writeStyle(frameElement, "--chart-panels-height", null);
            return;
          }
          const rects = plots.map((plot) => plot.getBoundingClientRect());
          const drawn = rects[0]?.height ?? 0;
          const laid = Number.parseFloat(getComputedStyle(first).height);
          const scale = drawn > 0 && laid > 0 ? drawn / laid : 1;
          const top = Math.min(...rects.map((rect) => rect.top));
          const bottom = Math.max(...rects.map((rect) => rect.bottom));
          const origin = frameElement.getBoundingClientRect().top + frameElement.clientTop * scale;
          writeStyle(frameElement, "--chart-panels-top", `${String((top - origin) / scale)}px`);
          writeStyle(frameElement, "--chart-panels-height", `${String((bottom - top) / scale)}px`);
        };

        /** Starts the entrance, or starts it again when whether the chart has one changes. */
        const watchEntrance = () => {
          const wanted = current.derived.intro !== "none" && !current.reduced;
          if (wanted === entrance) return;
          entrance = wanted;
          stopEntrance();
          const plot = frameElement.querySelector(':scope > [data-slot="chart-plot"]');
          if (!isHTMLElement(plot)) return;
          stopEntrance = runEntrance(
            {
              get: () => ({ phase }),
              set: (patch) => {
                if (patch.phase === phase) return;
                phase = patch.phase;
                if (phase === "started") send(ChartCoreMessage.Revealed());
              },
            },
            motion,
            figure,
            plot,
            wanted
          );
        };

        const activeOf = (state: DrawState): ActiveSlot =>
          state.active === null ? null : { slot: state.active, near: state.near };

        /** Writes the active state on the figure, as React Fuse's `markActive` does. */
        const markActive = (state: DrawState) => {
          const active = state.active;
          writeAttribute(figure, "data-active", active === null ? null : (state.source ?? ""));
          writeAttribute(figure, "data-pinned", state.pinned && active !== null ? "" : null);
          writeAttribute(figure, "data-near", active !== null && state.near !== null ? state.near : null);
          writeAttribute(figure, "data-highlight", state.highlight === null ? null : "");
          writeStyle(figure, "--chart-highlight", state.highlight === null ? null : String(state.highlight));
        };

        // Each data rule the rows broke warns once, as React Fuse's Root warns in every build.
        const warnOnce = createWarnOnce();
        const warn = (derived: Derived) => warnOnce(derived.issues);

        const draw = (next: DrawState, first: boolean) => {
          const previous = current;
          current = next;
          if (!first && next.derived !== previous.derived)
            send(ChartCoreMessage.Rederived({ derived: next.derived }));
          if (next.reduced !== previous.reduced || first) {
            motion.setReduced(next.reduced);
            followers.refresh();
          }
          watchEntrance();
          writeAttribute(figure, "data-chart-depth", depthOf(figure));
          warn(next.derived);
          const { derived } = next;
          const inputs = {
            model: derived.model,
            data: derived.data,
            config: derived.configKey,
            range: derived.rangeKey,
            domains: derived.domains,
            panels: derived.panels,
            orientation: derived.orientation,
          };
          commit = commit === null ? firstCommit(inputs) : nextCommit(commit, inputs, motion, barsBefore);
          const { update } = commit;
          if (update !== decided) {
            decided = update;
            if (update.kind === "data") motion.dataUpdated(update);
            for (const panel of derived.panels) reportLayoutDomain(update, panel.layout.keys, panel.y.domain);
            if (phase !== "waiting") {
              if (update.relays) motion.finish();
              if (update.kind === "range") {
                motion.finish();
                for (const animation of figure.getAnimations({ subtree: true })) {
                  if (Number.isFinite(animation.effect?.getComputedTiming().endTime ?? Infinity))
                    animation.finish();
                }
              }
            }
          }
          const from = {
            derived,
            parts: next.parts,
            plots: next.plots,
            strokes: next.strokes,
            phase: next.phase,
          };
          const commits =
            placedFrom === null ||
            placedFrom.derived !== from.derived ||
            placedFrom.parts !== from.parts ||
            placedFrom.plots !== from.plots ||
            placedFrom.strokes !== from.strokes ||
            placedFrom.phase !== from.phase;
          if (commits) {
            placedFrom = from;
            placement = {};
            placeMarks(update);
            barsBefore = next.parts.bars;
            drawSpan();
          }
          markActive(next);
          tooltip.sync();
          const active = activeOf(next);
          // A follower part that comes, goes or changes is a new parts snapshot, so only a commit
          // follows them, from one scan, and a pointer or key step scans nothing.
          if (commits) {
            const described = describedElements(figure);
            dotDrawer.sync(active, described);
            valueDrawer.sync(active, described);
            slotLabelDrawer.sync(active, described);
            followerDrawer.syncReveals(active, described);
            painted = [next.active, next.near, next.source];
            followers.paint(active, "commit");
            // The tooltip places last, over the marks every other follower has just moved, as React
            // Fuse's Tooltip follows the marks drawn before it.
            tooltip.follower.paint(active, "commit");
            return;
          }
          if (painted[0] === next.active && painted[1] === next.near && painted[2] === next.source) return;
          painted = [next.active, next.near, next.source];
          const cause = stepCause(next.source);
          paintStep(figure, cause === "snap-step" ? "snap" : "glide", () => {
            followers.paint(active, cause);
            tooltip.follower.paint(active, cause);
          });
        };

        const onMotion = (event: MediaQueryListEvent) =>
          send(ChartCoreMessage.ChangedMotion({ reduced: event.matches }));
        const frameObserver = view === null ? null : new view.ResizeObserver(drawSpan);

        yield* Effect.acquireRelease(
          Effect.sync(() => {
            query?.addEventListener("change", onMotion);
            if ((query?.matches ?? false) !== args.reduced)
              send(ChartCoreMessage.ChangedMotion({ reduced: query?.matches ?? false }));
            frameObserver?.observe(frameElement);
            draw(args, true);
          }),
          () =>
            Effect.sync(() => {
              stopEntrance();
              tooltip.dispose();
              query?.removeEventListener("change", onMotion);
              frameObserver?.disconnect();
              for (const drawer of drawers) drawer.dispose?.();
              followerDrawer.dispose();
              for (const id of [...marks.keys()]) motion.forget(id);
              discardStackFloors(motion);
            })
        );
        // The reader starts at once, inside the mount's synchronous startup, so it already waits when
        // the next render publishes its args, and draws them in that flush, before the browser paints.
        // A reader forked on the scheduler would miss a render that lands before its first turn, and
        // the browser would paint that render's marks at rest for a frame.
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) => Effect.sync(() => draw(next, false))),
          { startImmediately: true }
        );
      })
    )
);
