// The gauge's runtime, one mount on its cell: React Fuse's polar lifecycle and the gauge Root's loop.
// It moves the reading's one share of the domain on the motion loop, plays the entrance once the
// cell comes into view, marks the figure `data-entering` for the entrance's span, measures the
// dial, and draws every part from the share the loop shows through core's gauge drawings.
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as HtmlSubscription from "effect/ui/html/HtmlSubscription";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";

import { createChartMotion, SAME_PLOT } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import type { ChartMotion, Placement } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import type { EntrancePhase } from "@elmeragroup/fuse-core/components/chart/chart-store";
import { createGaugeFrame } from "@elmeragroup/fuse-core/components/chart/gauge-frame";
import { gaugeGeometry, gaugeSpan } from "@elmeragroup/fuse-core/components/chart/gauge-model";
import type { GaugeGeometry } from "@elmeragroup/fuse-core/components/chart/gauge-model";
import { DATA_MESSAGES } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { dotRings, rulerTicks } from "@elmeragroup/fuse-core/components/chart/layout/gauge";
import { isFullTurn } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import { introDelay, introTiming } from "@elmeragroup/fuse-core/components/chart/layout/polar-motion";
import { writeAttribute } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import { runEntrance } from "@elmeragroup/fuse-core/dom/chart/chart-entrance";
import {
  dotsDrawing,
  needleDrawing,
  readingDrawing,
  ringDrawing,
  rulerDrawing,
  sectorDrawing,
  trackDrawing,
} from "@elmeragroup/fuse-core/dom/chart/gauge-drawings";
import type { GaugeDrawing } from "@elmeragroup/fuse-core/dom/chart/gauge-drawings";
import { introPace } from "@elmeragroup/fuse-core/dom/chart/polar-pace";
import { isElement, isHTMLElement, isSVGElement } from "@elmeragroup/fuse-core/dom/dom-node";

import { motionHost } from "./chart-motion-host";
import { ownedBy, ownElements, depthOf } from "./chart-own";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** The mark the gauge places on its loop: the reading's share of the domain. */
const READING = "gauge-reading";

/**
 * What the gauge's mount draws from: the reading's share at rest, the domain and the sweep it lays
 * out on, whether the figure asks for an entrance, and whether the value was not a finite number.
 */
export const DrawGaugeArgs = Schema.Struct({
  rest: Schema.Finite,
  min: Schema.Finite,
  max: Schema.Finite,
  startAngle: Schema.Finite,
  endAngle: Schema.Finite,
  intro: Schema.Boolean,
  /** Whether the value broke the finite-number rule, which production draws as null and warns of. */
  nonFinite: Schema.Boolean,
});
type DrawGaugeArgs = typeof DrawGaugeArgs.Type;

/** What the mount tells the gauge's core: that the entrance started, which writes `data-drawn`. */
export const GaugeCoreMessage = UiSchema.TaggedEnum({ Drew: {} });
export type GaugeCoreMessage = typeof GaugeCoreMessage.Type;

/** A part's drawing for its node, from the gauge's geometry. */
type Drawer = (node: Element, geometry: GaugeGeometry) => GaugeDrawing | null;

/** The dial group inside a part's svg. */
const dialOf = (node: Element) => node.querySelector(":scope > [data-part='gauge-dial']");

/** Each painted part's drawing, by its slot. */
const DRAWERS = {
  "gauge-chart-track": (node, { sweep }) => {
    const dial = dialOf(node);
    return dial === null ? null : trackDrawing(dial, sweep);
  },
  "gauge-chart-fill": (node, { sweep }) => {
    const dial = dialOf(node);
    return dial === null ? null : readingDrawing(dial, sweep);
  },
  "gauge-chart-glow": (node, { sweep }) => {
    const dial = dialOf(node);
    return dial === null ? null : readingDrawing(dial, sweep);
  },
  "gauge-chart-needle": (node, { sweep }) => {
    const hand = node.querySelector(":scope > [data-part='gauge-dial'] > [data-part='hand']");
    return hand === null ? null : needleDrawing(hand, sweep);
  },
  // The ruler's ticks run evenly from `min`, one per interval and one more unless the sweep is a full
  // turn, so their count gives the intervals the part laid out.
  "gauge-chart-ruler": (node, { domain, sweep }) => {
    const count = node.querySelectorAll("[data-slot='gauge-chart-tick']").length;
    const ticks = isFullTurn(sweep) ? count : count - 1;
    return ticks < 1 ? null : rulerDrawing(node, rulerTicks(domain, sweep, { ticks, majorEvery: 1 }));
  },
  // The dots draw ring by ring from the outermost, as many rings as the part writes in `--_rings`.
  "gauge-chart-dots": (node, { sweep }) => {
    const dial = dialOf(node);
    const rings = isSVGElement(node) ? Number(node.style.getPropertyValue("--_rings")) : 0;
    return dial === null || rings < 1 ? null : dotsDrawing(dial, dotRings(sweep, rings));
  },
  "gauge-chart-sector": (node, { sweep }) => (isHTMLElement(node) ? sectorDrawing(node, sweep) : null),
  "gauge-chart-progress-ring": (node, { sweep }) => {
    const dial = dialOf(node);
    return dial === null ? null : ringDrawing(dial, sweep);
  },
} satisfies Readonly<Record<string, Drawer>>;

/** The drawings, looked up by the slot a node carries. */
const DRAWER_OF = new Map<string, Drawer>(Object.entries(DRAWERS));

/** A Ruler, whose variant changes the room at the rim. */
const RULER = '[data-slot="gauge-chart-ruler"]';

const PAINTED = Object.keys(DRAWERS)
  .map((slot) => `[data-slot="${slot}"]`)
  .join(", ");

/** The entrance's phase, which `runEntrance` reads and moves, and its watchers. */
const entranceStore = () => {
  let phase: EntrancePhase = "waiting";
  const watchers = new Set<() => void>();
  return {
    get: () => ({ phase }),
    set: (patch: { readonly phase: EntrancePhase }) => {
      if (patch.phase === phase) return;
      phase = patch.phase;
      for (const watcher of watchers) watcher();
    },
    subscribe: (watcher: () => void) => {
      watchers.add(watcher);
      return () => {
        watchers.delete(watcher);
      };
    },
  };
};

/**
 * Runs the gauge Root's runtime on its cell, which lives from an empty gauge to its readings. The
 * view draws every part at the reading's rest, and after each render this mount lays every part out
 * for the measured dial and paints it at the share the loop shows, before the browser paints, so a
 * new reading sweeps on from wherever the dial shows. It sends `Drew` once the entrance starts.
 */
export const DrawGauge = Mount.makeStream(
  "Fuse.GaugeChart.Draw",
  { args: DrawGaugeArgs, beforeCommit: true },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (node: unknown, args, changes) =>
    Stream.callback<GaugeCoreMessage>((queue) =>
      Effect.gen(function* () {
        if (!isHTMLElement(node)) return;
        const cell = node;
        const frameElement = cell.parentElement;
        const figure = frameElement?.parentElement ?? null;
        if (frameElement === null || !isHTMLElement(figure)) return;
        const view = cell.ownerDocument.defaultView;
        const frames = yield* HtmlSubscription.AnimationFrames;
        const query = view?.matchMedia(REDUCED_MOTION) ?? null;
        const reduced = () => query?.matches === true;
        const motion: ChartMotion = createChartMotion(motionHost(frames), reduced());
        const store = entranceStore();
        const gauge = createGaugeFrame();
        let current: DrawGaugeArgs = args;
        let geometry = gaugeGeometry("GaugeChart.Root", args.min, args.max, args.startAngle, args.endAngle);
        let placedShare: number | null = null;
        let commit = { kind: "initial" };
        let drew = false;
        let painters: readonly (() => void)[] = [];

        // The entrance's span marks the figure `data-entering`, so the center's digits count up with
        // the sweep. The kit gives a mount no way to tell hydration from a fresh mount, so the figure
        // never takes `data-grow`: every gauge keeps the tracks its first paint showed.
        let entering: ReturnType<typeof setTimeout> | null = null;
        const clearEntering = () => {
          if (entering !== null) clearTimeout(entering);
          entering = null;
          writeAttribute(figure, "data-entering", null);
        };
        const watchPhase = () => {
          if (store.get().phase !== "started" || drew) return;
          drew = true;
          Queue.offerUnsafe(queue, GaugeCoreMessage.Drew());
          if (!entrance) return;
          writeAttribute(figure, "data-entering", "");
          entering = setTimeout(clearEntering, gaugeSpan(introPace(figure, commit)));
        };
        const unwatch = store.subscribe(watchPhase);

        let entrance = false;
        let stopEntrance: () => void = () => undefined;
        /** Starts the entrance, or starts it again when whether the gauge has one changes. */
        const watchEntrance = () => {
          const wanted = current.intro && !reduced();
          if (wanted === entrance && placedShare !== null) return;
          entrance = wanted;
          stopEntrance();
          stopEntrance = runEntrance(store, motion, figure, cell, wanted);
        };

        /** Registers every painted part in the figure again, each at the share the loop shows. */
        const paint = () => {
          for (const remove of painters) remove();
          painters = ownElements(figure, frameElement, PAINTED).flatMap((part) => {
            const drawing = DRAWER_OF.get(part.getAttribute("data-slot") ?? "")?.(part, geometry) ?? null;
            if (drawing === null) return [];
            const { paint: draw, layout } = drawing;
            const { width } = geometry.sweep;
            return [
              gauge.register({
                layout,
                paint: draw === undefined ? undefined : (share) => draw(share * width),
              }),
            ];
          });
        };

        /**
         * CSS pixels per unit of the track's radius: the cell's width over the sweep box's, scaled by
         * the room the rim layers take, which `chart.css` computes into `--_gauge-track`.
         */
        const measure = () => {
          const { box } = geometry;
          const width = box.right - box.left;
          const track = Number.parseFloat(getComputedStyle(cell).getPropertyValue("--_gauge-track"));
          const unit = width > 0 ? cell.getBoundingClientRect().width / width : 0;
          gauge.measure({
            scale: unit * (Number.isFinite(track) && track > 0 ? track : 1),
            dpr: view?.devicePixelRatio ?? 1,
          });
        };

        /** How the reading reaches this commit's share, as React Fuse's polar commit decides. */
        const placementOf = (share: number, data: boolean): Placement => {
          const previous = placedShare;
          if (previous === null || (entrance && store.get().phase === "waiting")) {
            if (!entrance) return { kind: "snap" };
            const pace = introPace(figure, commit);
            return {
              kind: "enter",
              from: [0],
              delay: introDelay("gauge", 0, pace),
              ...introTiming("gauge", pace),
            };
          }
          // A new sweep whose share stays is geometry: the painters take the new sweep at the share
          // the loop shows, and a running sweep carries on with its momentum.
          if (!data || previous === share) return { kind: "settle", scale: SAME_PLOT };
          return { kind: "move", momentum: "keep" };
        };

        const draw = (next: DrawGaugeArgs) => {
          if (next.nonFinite && (current.nonFinite !== next.nonFinite || placedShare === null))
            console.warn(`GaugeChart.Root ${DATA_MESSAGES["non-finite-value"]}`);
          const data =
            next.rest !== current.rest ||
            next.min !== current.min ||
            next.max !== current.max ||
            next.startAngle !== current.startAngle ||
            next.endAngle !== current.endAngle;
          if (data) commit = { kind: "data" };
          current = next;
          geometry = gaugeGeometry("GaugeChart.Root", next.min, next.max, next.startAngle, next.endAngle);
          watchEntrance();
          writeAttribute(figure, "data-chart-depth", depthOf(figure));
          paint();
          measure();
          const placement = placementOf(next.rest, data);
          placedShare = next.rest;
          motion.place(READING, [next.rest], gauge.draw, placement);
          // This draw laid out and painted the parts the render patched, such as the center's digits
          // that a reading of another length swaps, so their records place nothing more.
          parts?.takeRecords();
        };

        const onMotion = () => {
          motion.setReduced(reduced());
          watchEntrance();
        };
        // A part added or dropped with no new reading, as a Zone or an outside Ruler that changes the
        // room at the rim, lays the dial out and paints it again before the browser paints, and so
        // does this gauge's Ruler turning inside or outside. Another part's variant lays nothing out.
        const laysOut = (record: MutationRecord) =>
          record.type === "childList" ||
          (isElement(record.target) && record.target.matches(RULER) && ownedBy(figure, record.target));
        const parts =
          view === null
            ? null
            : new view.MutationObserver((records) => {
                if (!records.some(laysOut)) return;
                paint();
                measure();
              });
        const sizes = view === null ? null : new view.ResizeObserver(measure);

        yield* Effect.acquireRelease(
          Effect.sync(() => {
            query?.addEventListener("change", onMotion);
            parts?.observe(frameElement, {
              childList: true,
              subtree: true,
              attributeFilter: ["data-variant"],
            });
            sizes?.observe(cell);
            draw(args);
            watchPhase();
          }),
          () =>
            Effect.sync(() => {
              stopEntrance();
              unwatch();
              clearEntering();
              query?.removeEventListener("change", onMotion);
              parts?.disconnect();
              sizes?.disconnect();
              for (const remove of painters) remove();
              motion.forget(READING);
            })
        );
        // The reader starts at once, inside the mount's synchronous startup, so it already waits when
        // the next render publishes its args, and draws them in that flush, before the browser paints.
        // A reader forked on the scheduler would miss a reading that lands before its first turn, and
        // the browser would paint the view's rest for a frame.
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) => Effect.sync(() => draw(next))),
          { startImmediately: true }
        );
      })
    )
);
