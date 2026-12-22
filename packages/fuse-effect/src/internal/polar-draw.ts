// The polar Root's runtime, one mount on its frame: React Fuse's polar lifecycle and the Root's loop.
// It plays the entrance once the cell comes into view, marks the figure `data-entering` for the
// entrance's span, writes the active state and the highlight on the figure, and places every mark
// the parts draw at rest on the motion loop, so each sweeps in, tweens to new data and leaves as a
// ghost as React Fuse's marks do.
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as HtmlSubscription from "effect/ui/html/HtmlSubscription";
import * as Mount from "effect/ui/Mount";

import { createChartMotion } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import type { ChartMotion } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import { polarPlacement } from "@elmeragroup/fuse-core/components/chart/chart-polar-commit";
import {
  maxTurn,
  polarEntranceSpan,
  rayAngle,
} from "@elmeragroup/fuse-core/components/chart/chart-polar-kernel";
import type { PolarModel, PolarUpdate } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import type { DialMeasure } from "@elmeragroup/fuse-core/components/chart/clock-chart-part";
import { sweepBox } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import { followSpring } from "@elmeragroup/fuse-core/components/chart/layout/spring";
import { writeAttribute, writeStyle } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import { runEntrance } from "@elmeragroup/fuse-core/dom/chart/chart-entrance";
import { stepCause } from "@elmeragroup/fuse-core/dom/chart/chart-followers";
import type { FollowerCause } from "@elmeragroup/fuse-core/dom/chart/chart-followers";
import { markActive } from "@elmeragroup/fuse-core/dom/chart/chart-polar-active";
import { createPolarFollow } from "@elmeragroup/fuse-core/dom/chart/chart-polar-follow";
import type { PolarFollow } from "@elmeragroup/fuse-core/dom/chart/chart-polar-follow";
import { leapSpring } from "@elmeragroup/fuse-core/dom/chart/chart-spring";
import { discardStackFloors, flushStackFloors } from "@elmeragroup/fuse-core/dom/chart/chart-stack-floors";
import { paintStep } from "@elmeragroup/fuse-core/dom/chart/chart-step-snap";
import { introPace } from "@elmeragroup/fuse-core/dom/chart/polar-pace";
import { isElement, isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

import { watchHighlightedToggle } from "./chart-legend-highlight";
import { ActiveSource } from "./chart-model";
import { motionHost } from "./chart-motion-host";
import { ownedBy, depthOf } from "./chart-own";
import { PART } from "./chart-parts";
import { createWarnOnce } from "./chart-warnings";
import { clockMarks, CLOCK_ATTRIBUTES, emphasisOf } from "./polar-draw-clock";
import { PIE_CORNER, PIE_LABELS_POSITION, pieMarks } from "./polar-draw-pie";
import { radarMarks } from "./polar-draw-radar";
import { radialMarks } from "./polar-draw-radial";
import { entranceStore } from "./polar-entrance";
import { POLAR_SERIES_KEY, PolarCoreMessage, PolarSchema } from "./polar-model";
import { createPolarTooltipPlacement } from "./polar-tooltip-place";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** What the polar Root's mount draws from: the model, the entrance and the active option. */
export const DrawPolarArgs = Schema.Struct({
  polar: PolarSchema,
  /** Whether the figure asks for an entrance. */
  intro: Schema.Boolean,
  reduced: Schema.Boolean,
  phase: Schema.Literals(["waiting", "started"]),
  active: Schema.NullOr(Schema.Finite),
  near: Schema.NullOr(Schema.Finite),
  source: Schema.NullOr(ActiveSource),
  pinned: Schema.Boolean,
  /** The highlighted key's place among the selectable keys, or null. */
  highlight: Schema.NullOr(Schema.Finite),
  /** The pointer's speed when it last moved the active option, in CSS pixels per millisecond. */
  speed: Schema.Finite,
  /** The chart's own id, which names its surface. */
  chart: Schema.String,
  /** The option the tooltip shows, which the in-view gate may keep shut, and its series. */
  tooltip: Schema.NullOr(Schema.Finite),
  tooltipNear: Schema.NullOr(Schema.Finite),
  /** Whether a closing popup still holds its option. */
  held: Schema.Boolean,
  /** How the in-view gate holds a default option's popup. */
  gate: Schema.Literals(["none", "shut", "open"]),
  /** The ids the figure's `aria-labelledby` names. */
  labelledBy: Schema.UndefinedOr(Schema.String),
});
type DrawPolarArgs = typeof DrawPolarArgs.Type;

/** What a family's marks see of one commit: the model, the commit and how a mark reaches it. */
export type PolarCommit = {
  readonly polar: PolarModel;
  /** The model the marks drew before this commit, or null for the first. */
  readonly before: PolarModel | null;
  readonly update: PolarUpdate;
  /** How one mark reaches its numbers in this commit, by its node, its stagger place and its start. */
  readonly placement: (
    node: Element,
    index: number,
    from: readonly number[],
    via?: { readonly from: readonly number[]; readonly to: readonly number[] }
  ) => ReturnType<typeof polarPlacement>;
};

/** A family's marks in one Root: placed on each commit, disposed with the mount. */
export type PolarMarks = {
  readonly place: (commit: PolarCommit) => void;
  /**
   * Paints what follows the active option, such as a radar's active dot and hand, after the follower
   * has turned to it, as React Fuse's followers paint.
   */
  readonly paint?: (active: number | null, cause: FollowerCause) => void;
  /** Redraws what reads the dial's measured size, such as a clock's wedges, once the cell resizes. */
  readonly resize?: () => void;
  readonly dispose: () => void;
};

/** What a family's marks bind to: the Root's loop, its figure and the frame that holds the parts. */
export type PolarHost = {
  readonly motion: ChartMotion;
  readonly figure: HTMLElement;
  readonly frame: HTMLElement;
  /** A loop id unique to this Root for a mark. */
  readonly idOf: (node: Element) => string;
  /** The Root's angle follower, which a radar's hand and active dots turn on. */
  readonly follow: PolarFollow;
  /** The dial as it draws: CSS pixels per unit of the outer radius, 0 before it is measured, and the device pixel ratio. */
  readonly measure: () => DialMeasure;
};

/** Each mounted Root's loop, by its figure, which the surface's pick reads the painted angles from. */
const motions = new WeakMap<Element, ChartMotion>();

/**
 * The loop of the Root a figure belongs to.
 *
 * @param figure - The Root's figure.
 * @returns The loop, or undefined before the Root's runtime mounts.
 */
export const polarMotionOf = (figure: Element): ChartMotion | undefined => motions.get(figure);

/**
 * Runs the polar Root's runtime on its frame, which lives from an empty chart to its data. The view
 * draws every mark at rest, and after each render this mount places every mark on the loop before
 * the browser paints, so new data moves the marks on from wherever they show. It sends `Drew` once
 * the entrance starts.
 */
export const DrawPolar = Mount.makeStream(
  "Fuse.PolarChart.Draw",
  { args: DrawPolarArgs, beforeCommit: true },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (node: unknown, args, changes) =>
    Stream.callback<PolarCoreMessage>((queue) =>
      Effect.gen(function* () {
        if (!isHTMLElement(node)) return;
        const frame = node;
        const figure = frame.parentElement;
        if (!isHTMLElement(figure)) return;
        const send = (message: PolarCoreMessage) => {
          Queue.offerUnsafe(queue, message);
        };
        const view = frame.ownerDocument.defaultView;
        const frames = yield* HtmlSubscription.AnimationFrames;
        const query = view?.matchMedia(REDUCED_MOTION) ?? null;
        const frameHost = motionHost(frames);
        const motion = createChartMotion(frameHost, args.reduced);
        const store = entranceStore();
        let current: DrawPolarArgs = args;
        const follow = createPolarFollow({
          frames: frameHost,
          reduced: () => motion.reduced(),
          spring: () => followSpring(current.speed),
          leapSpring,
          maxTurn: (radius) => maxTurn(radius, current.speed),
        });
        // The commit the model came from: the first render, or new data, which moves the marks.
        let update: PolarUpdate = { kind: "initial" };
        // The entrance reads its pace once, keyed on the Root's first commit.
        const pacing: PolarUpdate = update;
        let drawnPolar: PolarModel | null = null;
        let drawnPhase = store.get().phase;
        let drew = false;

        // Each mark's loop id and the commits it drew, by its node: the commit it drew last, and the
        // commit it was born in, which a mark that first draws in a data update enters on.
        const ids = new WeakMap<Element, string>();
        let marksMade = 0;
        const idOf = (mark: Element) => {
          const known = ids.get(mark);
          if (known !== undefined) return known;
          marksMade += 1;
          const made = `polar-mark-${String(marksMade)}`;
          ids.set(mark, made);
          return made;
        };
        const history = new WeakMap<Element, { previous: PolarUpdate | null; readonly born: PolarUpdate }>();
        let dial: DialMeasure = { scale: 0, dpr: 1 };
        const host: PolarHost = { motion, figure, frame, idOf, follow, measure: () => dial };
        // A chart keeps its family for its whole life, so the first args pick its marks.
        const marks: readonly PolarMarks[] = [
          args.polar.family === "radial"
            ? radialMarks(host)
            : args.polar.family === "radar"
              ? radarMarks(host)
              : args.polar.family === "clock"
                ? clockMarks(host)
                : pieMarks(host),
        ];
        const tooltip = createPolarTooltipPlacement(
          figure,
          frame,
          frameHost,
          () => ({
            polar: current.polar,
            chart: current.chart,
            slot: current.tooltip,
            near: current.tooltipNear,
            source: current.source,
            held: current.held,
            gate: current.gate,
            labelledBy: current.labelledBy,
            reduced: current.reduced,
          }),
          {
            closed: () => send(PolarCoreMessage.ClosedTooltip()),
            saw: (seen) => send(PolarCoreMessage.SawSurface({ seen })),
          },
          follow
        );

        // CSS pixels per unit of the outer radius, measured as the cell resizes, never on a step.
        const measureCell = () => {
          const cell = frame.querySelector(':scope > [data-slot="chart-polar-cell"]');
          const box = sweepBox(current.polar.sweep);
          const width = box.right - box.left;
          const scale = isElement(cell) && width > 0 ? cell.getBoundingClientRect().width / width : 0;
          const dpr = view?.devicePixelRatio ?? 1;
          const changed = scale !== dial.scale || dpr !== dial.dpr;
          dial = { scale, dpr: dpr > 0 ? dpr : 1 };
          follow.measure(scale);
          if (changed) for (const family of marks) family.resize?.();
        };
        const cellSizes = view === null ? null : new view.ResizeObserver(measureCell);

        // The active option and its source last painted, so only a reader's step turns the follower.
        let painted: readonly [number | null, number | null, string | null] = [null, null, null];
        /** Turns the follower to the active option and paints what follows it. */
        const paintActive = (next: DrawPolarArgs, cause: FollowerCause) => {
          const active = next.active === null ? null : { slot: next.active, near: next.near };
          follow.retarget(rayAngle(next.polar, active), cause);
          for (const family of marks) family.paint?.(next.active, cause);
        };

        // The entrance's span marks the figure `data-entering`, and a chart that leaves its empty state
        // once the entrance has started marks `data-grow` too, so its tracks grow in. The kit gives a
        // mount no way to tell hydration from a fresh mount, so the first entrance never grows.
        let entering: ReturnType<typeof setTimeout> | null = null;
        const clearEntering = () => {
          if (entering !== null) clearTimeout(entering);
          entering = null;
          writeAttribute(figure, "data-entering", null);
          writeAttribute(figure, "data-grow", null);
        };
        let entrance = false;
        const mark = (grow: boolean) => {
          if (!entrance) return;
          if (entering !== null) clearTimeout(entering);
          writeAttribute(figure, "data-entering", "");
          writeAttribute(figure, "data-grow", grow ? "" : null);
          // The figure's own pace, so a consumer's --chart-intro or --chart-stagger holds the state as long.
          entering = setTimeout(clearEntering, polarEntranceSpan(current.polar, introPace(figure, pacing)));
        };
        const watchPhase = () => {
          if (store.get().phase !== "started" || drew) return;
          drew = true;
          send(PolarCoreMessage.Drew());
          mark(false);
        };
        const unwatch = store.subscribe(watchPhase);

        let stopEntrance: () => void = () => undefined;
        /** Starts the entrance, or starts it again when whether the Root has one changes. */
        const watchEntrance = (first: boolean) => {
          const wanted = current.intro && !current.reduced;
          if (wanted === entrance && !first) return;
          entrance = wanted;
          stopEntrance();
          const cell = frame.querySelector(':scope > [data-slot="chart-polar-cell"]');
          if (!isHTMLElement(cell)) return;
          stopEntrance = runEntrance(store, motion, figure, cell, wanted);
        };

        /** Places every mark for this commit, as each React Fuse mark's layout effect does. */
        const placeMarks = () => {
          const { polar } = current;
          const phase = store.get().phase;
          const commit: PolarCommit = {
            polar,
            before: drawnPolar,
            update,
            placement: (mark, index, from, via) => {
              const own = history.get(mark) ?? { previous: null, born: update };
              history.set(mark, { previous: update, born: own.born });
              return polarPlacement({
                previous: own.previous,
                update,
                phase,
                entrance,
                born: own.born === update,
                family: polar.family,
                pace: () => introPace(figure, update),
                index,
                from,
                via,
              });
            },
          };
          for (const family of marks) family.place(commit);
          // A stacked clock Column records its floors, which settle once every mark has placed.
          flushStackFloors(motion);
          drawnPolar = polar;
          drawnPhase = phase;
        };

        // Each data rule the rows broke warns once, as React Fuse's Root warns in every build.
        const warnOnce = createWarnOnce();
        const warn = (polar: PolarModel) => warnOnce(polar.issues);

        const draw = (next: DrawPolarArgs, first: boolean) => {
          // The records of the patch this draw follows, which it handles here as the parts
          // observer would, so the observer runs only for a part that changes with no new args.
          const patched = parts?.takeRecords() ?? [];
          const previous = current;
          current = next;
          if (first || next.polar !== previous.polar) warn(next.polar);
          if (first || next.reduced !== previous.reduced) motion.setReduced(next.reduced);
          watchEntrance(first);
          writeAttribute(figure, "data-chart-depth", depthOf(figure));
          if (!first && next.polar !== previous.polar) {
            send(PolarCoreMessage.Rederived({ polar: next.polar }));
            update = { kind: "data" };
            // A chart that leaves its empty state grows its tracks, as nothing painted them before.
            if (previous.polar.empty && !next.polar.empty && store.get().phase === "started") mark(true);
          }
          const commits = first || next.polar !== drawnPolar || store.get().phase !== drawnPhase;
          if (commits || patched.some(marked)) placeMarks();
          markActive(figure, {
            active: next.active === null ? null : { slot: next.active, near: next.near },
            source: next.source,
            pinned: next.pinned,
          });
          writeAttribute(figure, "data-highlight", next.highlight === null ? null : "");
          writeStyle(figure, "--chart-highlight", next.highlight === null ? null : String(next.highlight));
          const step: typeof painted = [next.active, next.near, next.source];
          if (commits) {
            painted = step;
            paintActive(next, "commit");
          } else if (painted.some((value, index) => value !== step[index])) {
            painted = step;
            // A pointer step turns the follower, and a keyboard step lands it and every transition
            // it sets off at once.
            const cause = stepCause(next.source);
            paintStep(figure, cause === "snap-step" ? "snap" : "glide", () => paintActive(next, cause));
          }
          watchToggles();
          watchEmphasis();
          tooltip.sync();
          // What this draw wrote, such as the ghosts the marks add, places nothing more.
          parts?.takeRecords();
        };

        const onMotion = (event: MediaQueryListEvent) =>
          send(PolarCoreMessage.ChangedMotion({ reduced: event.matches }));
        // A mark added or dropped with no new model, as a consumer that adds a Track, places its marks
        // before the browser paints. A change outside every layer, such as the tooltip's text, places
        // nothing, and neither do the ghosts and crossfade copies the marks add and remove themselves.
        const ghost = (child: Node) =>
          isElement(child) && (child.hasAttribute("data-ghost") || child.hasAttribute("data-outgoing"));
        // A record inside a polar chart nested in this one's body is that chart's own.
        const own = (target: Element | null) => target !== null && ownedBy(figure, target);
        const marked = (record: MutationRecord) => {
          const target = isElement(record.target) ? record.target : null;
          if (!own(target)) return false;
          // A layer that names another series, other slots or another look draws again.
          if (record.type === "attributes") return target?.hasAttribute("data-polar-layer") === true;
          const children = [...record.addedNodes, ...record.removedNodes];
          if (children.length > 0 && children.every(ghost)) return false;
          return (
            target?.closest("[data-polar-layer]") != null ||
            children.some(
              (child) =>
                isElement(child) &&
                (child.hasAttribute("data-polar-layer") || child.querySelector("[data-polar-layer]") !== null)
            )
          );
        };
        // A legend toggle group in the chart's body makes Enter and a plot press select, so the core
        // learns when one comes or goes.
        let toggles = false;
        // The slots each clock Column emphasizes, which its options name.
        let emphasis = "{}";
        const watchEmphasis = () => {
          const next = emphasisOf(frame, figure);
          const text = JSON.stringify(next);
          if (text === emphasis) return;
          emphasis = text;
          send(PolarCoreMessage.ChangedEmphasis({ emphasis: next }));
        };
        const watchHighlight = watchHighlightedToggle(
          figure,
          () => send(PolarCoreMessage.Highlighted({ key: null })),
          yield* Effect.abortSignal
        );
        const watchToggles = () => {
          watchHighlight();
          const present = [...frame.querySelectorAll(`[${PART}="legend-toggle-group"]`)].some((group) =>
            own(group)
          );
          if (present === toggles) return;
          toggles = present;
          send(PolarCoreMessage.ChangedToggles({ present }));
        };
        const parts =
          view === null
            ? null
            : new view.MutationObserver((records) => {
                watchToggles();
                watchEmphasis();
                if (records.some(marked)) placeMarks();
                // A Tooltip part that comes or goes, or a popup that opens, places the popup.
                tooltip.sync();
              });

        yield* Effect.acquireRelease(
          Effect.sync(() => {
            query?.addEventListener("change", onMotion);
            if ((query?.matches ?? false) !== args.reduced)
              send(PolarCoreMessage.ChangedMotion({ reduced: query?.matches ?? false }));
            motions.set(figure, motion);
            parts?.observe(frame, {
              childList: true,
              subtree: true,
              // A layer's variant, such as a clock Scrubber's line or band, which its paint reads.
              attributeFilter: [
                POLAR_SERIES_KEY,
                PIE_CORNER,
                PIE_LABELS_POSITION,
                "data-variant",
                ...CLOCK_ATTRIBUTES,
              ],
            });
            const cell = frame.querySelector(':scope > [data-slot="chart-polar-cell"]');
            if (cell !== null) cellSizes?.observe(cell);
            measureCell();
            send(PolarCoreMessage.Measured());
            draw(args, true);
            watchPhase();
          }),
          () =>
            Effect.sync(() => {
              if (motions.get(figure) === motion) motions.delete(figure);
              stopEntrance();
              unwatch();
              clearEntering();
              query?.removeEventListener("change", onMotion);
              parts?.disconnect();
              cellSizes?.disconnect();
              tooltip.dispose();
              // A turn under way when the chart leaves stops with it.
              follow.retarget(null, "commit");
              for (const family of marks) family.dispose();
              discardStackFloors(motion);
            })
        );
        // The reader starts at once, inside the mount's synchronous startup, so it already waits when
        // the next render publishes its args, and draws them in that flush, before the browser paints.
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) => Effect.sync(() => draw(next, false))),
          { startImmediately: true }
        );
      })
    )
);
