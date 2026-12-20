// The live line Root's runtime, one mount on its frame: it owns the clock and the pointer and
// keyboard store, measures the plot, and draws every frame of the clock into the parts through core's
// frame writers, so a frame renders nothing. It reports to the core when the shown feed, the active
// reading or a sizer's labels change, and turns the surface's pointer, keys and focus into
// store changes.
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as HtmlSubscription from "effect/ui/html/HtmlSubscription";
import * as Mount from "effect/ui/Mount";

import type { ValueFormat } from "@elmeragroup/fuse-core/components/chart/chart-types";
import { valueTickStep } from "@elmeragroup/fuse-core/components/chart/format/value-format";
import { coarsestAxisStep } from "@elmeragroup/fuse-core/components/chart/layout/axis-step";
import { createLiveClock } from "@elmeragroup/fuse-core/components/chart/layout/live-clock";
import type { LiveClockHost, LiveFeed } from "@elmeragroup/fuse-core/components/chart/layout/live-clock";
import type { LiveMode } from "@elmeragroup/fuse-core/components/chart/layout/live-clock";
import type { LiveLineChartCurve } from "@elmeragroup/fuse-core/components/chart/layout/live-window";
import type { ChartPlot } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { hairline } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { walkStepOf } from "@elmeragroup/fuse-core/components/chart/layout/walk-step";
import type {
  LiveLineChartTimeFormat,
  LiveText,
} from "@elmeragroup/fuse-core/components/chart/live-line-chart-text";
import {
  createLiveSizer,
  liveSizerFit,
  liveWidest,
} from "@elmeragroup/fuse-core/components/chart/live-line-sizer";
import type { LiveSizerFit, LiveWidest } from "@elmeragroup/fuse-core/components/chart/live-line-sizer";
import {
  createLiveStore,
  followLiveFrame,
  liveStepTime,
  pickLiveAt,
} from "@elmeragroup/fuse-core/components/chart/live-line-store";
import type { LiveActive } from "@elmeragroup/fuse-core/components/chart/live-line-store";
import { hasFocus } from "@elmeragroup/fuse-core/dom/active-element";
import { writeAttribute, writeStyle } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import { partSelector } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import { measureElement, samePlot } from "@elmeragroup/fuse-core/dom/chart/chart-plot-measure";
import type { LayoutSize } from "@elmeragroup/fuse-core/dom/chart/chart-plot-measure";
import {
  createLiveGrid,
  createLiveTimeAxis,
  createLiveValueAxis,
  drawLiveBadge,
  drawLiveCrosshair,
  drawLiveDot,
  drawLiveOption,
  drawLivePath,
  drawLiveTooltip,
  liveTooltipRoom,
  LIVE_ESTIMATE_PX,
  liveGeometryOf,
  liveTimeLabelWidths,
} from "@elmeragroup/fuse-core/dom/chart/live-line-draw";
import type {
  LiveCrosshairNodes,
  LiveFrameWriter,
  LiveTimeAxisOptions,
  LiveTimeLabelWidths,
  LiveValueAxisOptions,
} from "@elmeragroup/fuse-core/dom/chart/live-line-draw";
import { isElement, isHTMLElement, isNode, isSVGElement } from "@elmeragroup/fuse-core/dom/dom-node";

import { motionHost } from "./chart-motion-host";
import { ownedBy, ownElements, depthOf } from "./chart-own";
import { CHART_CURVES, curveIn } from "./chart-parts";
import { escapeDismisses, focusOption, optionElement, optionKey } from "./chart-surface-input";
import { createWarnOnce } from "./chart-warnings";
import {
  LIVE_CURVE,
  LIVE_FORMAT,
  LIVE_NOW,
  LIVE_SCOPE,
  LIVE_SIZER,
  LiveCoreMessage,
  LiveFeedSchema,
  LiveIssueRecord,
  LiveModeSchema,
  LiveTextSchema,
  timeFormatOf,
  valueFormatOf,
} from "./live-line-model";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** What the live line Root's mount draws from. */
export const DrawLiveArgs = Schema.Struct({
  /** The chart's own id, which names its surface and options. */
  chart: Schema.String,
  /** Root's feed, which the clock takes. */
  feed: LiveFeedSchema,
  text: LiveTextSchema,
  mode: LiveModeSchema,
  measured: Schema.Boolean,
  /** The option a keyboard step mounted, which takes focus, or null. */
  focus: Schema.NullOr(Schema.Finite),
  /** The current option's number, the option the readout writes on. */
  current: Schema.Finite,
  /** The widest label each sizer holds in the core, which the runtime keeps in step. */
  widest: Schema.Record(Schema.String, Schema.String),
  /** The data rules the readings and the value broke. */
  issues: Schema.Array(LiveIssueRecord),
});
type DrawLiveArgs = typeof DrawLiveArgs.Type;

/** Whether two active readings are one. */
const sameActive = (left: LiveActive | null, right: LiveActive | null): boolean =>
  left?.time === right?.time && left?.source === right?.source;

/** A layer and the path it draws. */
type PathLayer = { readonly layer: Element; readonly path: Element };

/**
 * The chart's own parts the frames draw, read after each render and each change to the parts, so a
 * frame queries nothing.
 */
type Scanned = {
  readonly grids: readonly Element[];
  /** Each time axis and its own format, or undefined for Root's. */
  readonly timeAxes: readonly {
    readonly axis: Element;
    readonly format: LiveLineChartTimeFormat | undefined;
  }[];
  /** Each value axis's tick list, effective format and sizer. */
  readonly valueAxes: readonly {
    readonly ticks: Element;
    readonly format: ValueFormat;
    readonly size: ReturnType<typeof createLiveSizer>;
    readonly resized: (fit: LiveSizerFit) => boolean;
  }[];
  readonly areas: readonly PathLayer[];
  readonly lines: readonly PathLayer[];
  readonly dots: readonly { readonly layer: Element; readonly group: Element }[];
  readonly pills: readonly HTMLElement[];
  readonly crosshairs: readonly LiveCrosshairNodes[];
  readonly popups: readonly HTMLElement[];
  /** The option that holds focus, which the readout writes on. A key step renders a new one. */
  readonly option: HTMLElement | null;
};

/** The curves a Line and an Area take: every cartesian curve but `monotone-y` and `natural`. */
const CURVES = CHART_CURVES.filter(
  (curve): curve is LiveLineChartCurve => curve !== "monotone-y" && curve !== "natural"
);

/** The curve a Line or an Area names. */
const curveOf = (node: Element): LiveLineChartCurve =>
  curveIn(CURVES, node.getAttribute(LIVE_CURVE), "monotone");

/** The elements whose children the frame writers keep: the grid's lines and the axes' labels. */
const TICK_LISTS = [
  '[data-slot="chart-grid"][data-live]',
  '[data-slot="chart-x-axis"][data-live]',
  '[data-slot="chart-y-axis"][data-live] > [data-part="ticks"]',
].join(", ");

/**
 * Runs the live line Root's runtime on its frame. The view draws the parts' elements, and the
 * clock's frames draw into them, as React Fuse's parts draw through their frame subscriptions. It
 * sends `ShowedFeed` for a new feed, `SizedAxes` for new sizing labels, `Activated` when another
 * reading becomes active, `Measured` once the plot is measured and `HeldWidest` when a sizer's
 * widest label changes or the view stops drawing the sizer.
 */
export const DrawLive = Mount.makeStream(
  "Fuse.LiveLineChart.Draw",
  { args: DrawLiveArgs, beforeCommit: true },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (node: unknown, args, changes) =>
    Stream.callback<LiveCoreMessage>((queue) =>
      Effect.gen(function* () {
        if (!isHTMLElement(node)) return;
        const frame = node;
        const figure = frame.parentElement;
        if (!isHTMLElement(figure)) return;
        const send = (message: LiveCoreMessage) => {
          Queue.offerUnsafe(queue, message);
        };
        const view = frame.ownerDocument.defaultView;
        const frames = yield* HtmlSubscription.AnimationFrames;
        const query = view?.matchMedia(REDUCED_MOTION) ?? null;
        // The window ends at `Date.now()`, the clock the consumer's feed stamps its readings with, as
        // React Fuse's Root reads it. Glides and frames keep the frame clock.
        const host: LiveClockHost = { ...motionHost(frames), epoch: () => Date.now() };
        const clock = createLiveClock(host, args.feed);
        const store = createLiveStore();
        let current: DrawLiveArgs = args;
        let plot: ChartPlot | null = null;
        let observed: LayoutSize | null = null;
        // What the core last heard about the feed, the sizers and the active reading.
        let sentFeed: LiveFeed = args.feed;
        // The domain step of the feed the clock took last, which a running clock's frame takes only
        // from its next tick, so the sizers read it here.
        let fedStep = args.feed.finestStep ?? 0;
        let sentFit = liveSizerFit(clock.get(), current.mode, fedStep);
        let sentActive: LiveActive | null = null;
        // Each part's frame writer, which keeps its ticks between frames, by its element.
        const grids = new WeakMap<Element, LiveFrameWriter<LiveMode>>();
        const timeAxes = new WeakMap<Element, LiveFrameWriter<LiveTimeAxisOptions>>();
        const valueAxes = new WeakMap<Element, LiveFrameWriter<LiveValueAxisOptions>>();
        // Each time axis's font size over 12 px, read after each render and resize, never per frame.
        const scales = new WeakMap<Element, number>();
        // Each axis format this chart has drawn with, by its id, so a format that stays keeps its
        // object when the words change, and the axes keep their labels.
        const timeFormats = new Map<string, LiveLineChartTimeFormat>();
        const valueFormats = new Map<string, ValueFormat>();
        const keptFormat = <F>(
          kept: Map<string, F>,
          id: string | null,
          lookup: (text: LiveText, id: string) => F | undefined
        ): F | undefined => {
          if (id === null) return undefined;
          const held = kept.get(id);
          if (held !== undefined) return held;
          const found = lookup(current.text, id);
          if (found !== undefined) kept.set(id, found);
          return found;
        };
        // Each format's label widths, by the format object the chart keeps for its id.
        const widths = new WeakMap<LiveText, Map<LiveLineChartTimeFormat | null, LiveTimeLabelWidths>>();
        // The widest label each sizer has held, by its name.
        const widest = new Map<string, LiveWidest>();

        /** The chart's own elements under a selector, not a nested chart's. */
        const own = (selector: string): Element[] => ownElements(figure, frame, selector);
        const pathLayers = (slot: string): PathLayer[] =>
          own(`[data-slot="${slot}"]`).flatMap((layer) => {
            const path = layer.querySelector(`[data-slot="${slot}-path"]`);
            return path === null ? [] : [{ layer, path }];
          });
        const scan = (): Scanned => ({
          grids: own('[data-slot="chart-grid"][data-live]'),
          timeAxes: own('[data-slot="chart-x-axis"][data-live]').map((axis) => ({
            axis,
            format: keptFormat(timeFormats, axis.getAttribute(LIVE_FORMAT), timeFormatOf),
          })),
          valueAxes: own('[data-slot="chart-y-axis"][data-live] > [data-part="ticks"]').map((ticks) => {
            const { text } = current;
            const id = ticks.parentElement?.getAttribute(LIVE_FORMAT) ?? null;
            const format = keptFormat(valueFormats, id, valueFormatOf) ?? text.valueFormat;
            const size = createLiveSizer(text.locale, format);
            let labels = size(sentFit);
            const resized = (fit: LiveSizerFit) => {
              const next = size(fit);
              const changed = next !== labels;
              labels = next;
              return changed;
            };
            return { ticks, format, size, resized };
          }),
          areas: pathLayers("live-line-chart-area"),
          lines: pathLayers("live-line-chart-line"),
          dots: own('[data-slot="live-line-chart-live-dot"]').flatMap((layer) => {
            const group = layer.querySelector(":scope > g");
            return group === null ? [] : [{ layer, group }];
          }),
          pills: own('[data-slot="live-line-chart-badge"] > [data-part="pill"]').filter(isHTMLElement),
          crosshairs: own('[data-slot="live-line-chart-crosshair"]').flatMap((layer) => {
            const group = layer.querySelector(":scope > g");
            const rule = layer.querySelector('[data-slot="live-line-chart-crosshair-rule"]');
            const ring = layer.querySelector('[data-slot="chart-dot"]');
            return group === null || rule === null || ring === null ? [] : [{ group, rule, ring }];
          }),
          popups: own(`[data-slot="live-line-chart-tooltip"] > ${partSelector("tooltip")}`).filter(
            isHTMLElement
          ),
          option: (() => {
            const plane = surface();
            return plane === null ? null : optionElement(plane, current.chart, current.current);
          })(),
        });
        const plotElement = () => frame.querySelector(':scope > [data-slot="chart-plot"]');
        // Read under the frame, so a chart in a shadow root finds its own surface.
        const surface = () => {
          const plane = frame.querySelector(':scope > [data-slot="chart-surface"]');
          return isHTMLElement(plane) ? plane : null;
        };
        let scanned = scan();
        // The clock's domain leaves room for the coarsest value axis drawn, as React Fuse's YAxis
        // registers its step with Root. It takes a feed again when Root's feed or that step changes.
        let fedFeed: LiveFeed | null = null;
        let fedAxisStep = 0;
        const feedClock = (feed: LiveFeed) => {
          const axisStep = coarsestAxisStep(scanned.valueAxes.map(({ format }) => valueTickStep(format)));
          if (feed === fedFeed && axisStep === fedAxisStep) return;
          fedFeed = feed;
          fedAxisStep = axisStep;
          fedStep = Math.max(feed.finestStep ?? 0, axisStep);
          clock.feed(fedStep === feed.finestStep ? feed : { ...feed, finestStep: fedStep });
        };

        const widthsOf = (text: LiveText, format: LiveLineChartTimeFormat | undefined) => {
          const byFormat = widths.get(text) ?? new Map<LiveLineChartTimeFormat | null, LiveTimeLabelWidths>();
          widths.set(text, byFormat);
          const key = format ?? null;
          const known = byFormat.get(key);
          if (known !== undefined) return known;
          const made = liveTimeLabelWidths(text, format);
          byFormat.set(key, made);
          return made;
        };

        /** Reads each time axis's font size, which a larger root size or text zoom raises. */
        const readScales = () => {
          for (const { axis } of scanned.timeAxes) {
            const size = Number.parseFloat(getComputedStyle(axis).fontSize);
            scales.set(axis, size > 0 ? size / LIVE_ESTIMATE_PX : 1);
          }
        };

        /** Draws the readout parts and the option, which follow the store as well as the frames. */
        const drawReadout = () => {
          if (plot === null) return;
          const shown = clock.get();
          const geometry = liveGeometryOf(shown, plot);
          for (const nodes of scanned.crosshairs) drawLiveCrosshair(nodes, shown, geometry, store);
          for (const popup of scanned.popups)
            drawLiveTooltip(popup, shown, geometry, store, () => liveTooltipRoom(popup));
          if (scanned.option !== null) drawLiveOption(scanned.option, shown, geometry, store.active());
        };

        /** Draws the clock's frame into every part. */
        const drawFrame = () => {
          if (plot === null) return;
          const shown = clock.get();
          const geometry = liveGeometryOf(shown, plot);
          const { mode, text } = current;
          const rule = `${String(hairline(plot.box))}px`;
          for (const grid of scanned.grids) {
            if (isSVGElement(grid)) writeStyle(grid, "--_rule-width", rule);
            const write = grids.get(grid) ?? createLiveGrid(grid);
            grids.set(grid, write);
            write(shown, geometry, mode);
          }
          for (const { axis, format } of scanned.timeAxes) {
            const write = timeAxes.get(axis) ?? createLiveTimeAxis(axis);
            timeAxes.set(axis, write);
            write(shown, geometry, {
              mode,
              text,
              format,
              widths: widthsOf(text, format),
              scale: scales.get(axis) ?? 1,
            });
          }
          const fit = scanned.valueAxes.length === 0 ? sentFit : liveSizerFit(shown, mode, fedStep);
          let resize = false;
          for (const { ticks, format, resized } of scanned.valueAxes) {
            if (resized(fit)) resize = true;
            const write = valueAxes.get(ticks) ?? createLiveValueAxis(ticks);
            valueAxes.set(ticks, write);
            write(shown, geometry, {
              mode,
              locale: text.locale,
              timeZone: text.timeZone,
              format,
            });
          }
          if (resize) {
            sentFit = fit;
            send(LiveCoreMessage.SizedAxes({ fit: sentFit }));
          }
          for (const { layer, path } of scanned.areas)
            drawLivePath(layer, path, shown, geometry, curveOf(layer), "area");
          for (const { layer, path } of scanned.lines)
            drawLivePath(layer, path, shown, geometry, curveOf(layer), "line");
          for (const { layer, group } of scanned.dots) drawLiveDot(layer, group, shown, geometry);
          for (const pill of scanned.pills) drawLiveBadge(pill, shown, geometry);
          drawReadout();
        };

        /** Each clock frame: the active reading follows it, the parts draw it, and a new feed reports. */
        const onFrame = () => {
          const shown = clock.get();
          followLiveFrame(shown, store);
          drawFrame();
          if (shown.feed !== sentFeed) {
            sentFeed = shown.feed;
            send(LiveCoreMessage.ShowedFeed({ feed: shown.feed }));
          }
        };

        const onStore = () => {
          const active = store.active();
          if (!sameActive(active, sentActive)) {
            sentActive = active;
            send(LiveCoreMessage.Activated({ active }));
          }
          drawReadout();
        };

        /**
         * Each sizer's widest label, read off its labels printed now, kept in the core when it
         * differs. A sizer this frame no longer draws drops its label from both.
         */
        const scanSizers = () => {
          const drawn = new Set<string>();
          const fit = liveSizerFit(clock.get(), current.mode, fedStep);
          for (const sizer of own(`[${LIVE_SIZER}]`)) {
            const name = sizer.getAttribute(LIVE_SIZER) ?? "";
            // Two axes on one side in one format share a name and print the same labels.
            if (drawn.has(name)) continue;
            drawn.add(name);
            // A newly mounted axis can still have the labels from before the feed changed.
            // Record its widest label from the clock before the next render updates the sizer.
            const axis = scanned.valueAxes.find(({ ticks }) => ticks.parentElement === sizer.parentElement);
            const now =
              axis?.size(fit) ??
              [...sizer.querySelectorAll(`:scope > [${LIVE_NOW}]`)].map((label) => label.textContent);
            const held = liveWidest(widest.get(name) ?? null, now, sizer.getAttribute(LIVE_SCOPE) ?? "");
            widest.set(name, held);
            // The core holds the widest label while the view still prints it, so the render that
            // first prints a narrower label prints the widest one beside it.
            if ((current.widest[name] ?? null) !== held.text)
              send(LiveCoreMessage.HeldWidest({ sizer: name, text: held.text }));
          }
          // The mount prunes only the names it tracks, so another frame's labels stay in the core.
          for (const name of widest.keys()) {
            if (drawn.has(name)) continue;
            widest.delete(name);
            send(LiveCoreMessage.HeldWidest({ sizer: name, text: null }));
          }
        };

        const measure = () => {
          const element = plotElement();
          if (!isHTMLElement(element)) return;
          const next = measureElement(element, observed);
          if (samePlot(plot, next)) return;
          plot = next;
          if (!current.measured) send(LiveCoreMessage.Measured());
          // A plot that resizes under a resting pointer keeps the crosshair under the pointer: its
          // share is read again from its client x over the new box, and the reading nearest it
          // picked again, as the frames' follow does.
          const plane = surface();
          if (plane === null || store.pointer() === null) return;
          store.reproject(plane.getBoundingClientRect());
          const share = store.pointer();
          if (share !== null && store.active()?.source !== "keyboard" && !store.dismissed())
            pickLiveAt(clock.get(), store, share);
        };

        // Each data rule the readings broke warns once, as React Fuse's Root warns.
        const warnOnce = createWarnOnce();
        const warn = (next: DrawLiveArgs) => warnOnce(next.issues);

        const draw = (next: DrawLiveArgs, first: boolean) => {
          const previous = current;
          current = next;
          if (first || next.issues !== previous.issues) warn(next);
          // The mode goes first, so a Root that mounts paused holds the first frame, at the latest reading.
          if (first || next.mode !== previous.mode) clock.setMode(next.mode);
          writeAttribute(figure, "data-chart-depth", depthOf(figure));
          scanned = scan();
          feedClock(next.feed);
          measure();
          readScales();
          scanSizers();
          drawFrame();
          const shown = surface();
          if (!first && shown !== null) focusOption(shown, next.chart, next.focus, previous.focus);
          // This draw scanned and drew the parts the render patched, so their records draw nothing more.
          parts?.takeRecords();
        };

        // The surface's events reach the frame, and only this chart's surface acts.
        const surfaceOf = (target: EventTarget | null): HTMLElement | null => {
          const plane = surface();
          return plane !== null && isNode(target) && plane.contains(target) ? plane : null;
        };
        const track = (event: PointerEvent, plane: HTMLElement) => {
          store.point({ clientX: event.clientX, box: plane.getBoundingClientRect() });
          const share = store.pointer();
          if (share !== null) pickLiveAt(clock.get(), store, share);
        };
        const release = () => {
          store.point(null);
          if (store.active()?.source === "pointer") store.activate(null);
        };
        const onPointerMove = (event: PointerEvent) => {
          const plane = surfaceOf(event.target);
          if (plane !== null) track(event, plane);
        };
        const onPointerDown = (event: PointerEvent) => {
          const plane = surfaceOf(event.target);
          if (plane !== null && event.pointerType !== "mouse") track(event, plane);
        };
        const onPointerUp = (event: PointerEvent) => {
          if (surfaceOf(event.target) !== null && event.pointerType !== "mouse") release();
        };
        const onPointerCancel = (event: PointerEvent) => {
          if (surfaceOf(event.target) !== null) release();
        };
        const onPointerOut = (event: PointerEvent) => {
          // A mouse that leaves the surface, as React Fuse's `pointerleave` on it.
          if (event.pointerType !== "mouse" || surfaceOf(event.target) === null) return;
          if (surfaceOf(event.relatedTarget) === null) release();
        };
        const onKeyDown = (event: KeyboardEvent) => {
          const key = optionKey(event);
          if (key === null || surfaceOf(event.target) === null) return;
          // Escape dismisses the active reading. A pointer that rests on the plot does not undo the
          // dismissal, and the next step or pointer move does.
          if (escapeDismisses(event, store.active() !== null, () => store.dismiss())) return;
          // The keys step as the scatter surface's do, through the same listbox map.
          const to = walkStepOf(key);
          if (to === undefined) return;
          const time = liveStepTime(clock.get(), store, to);
          if (time !== null) {
            send(LiveCoreMessage.HandedOff());
            store.activate({ time, source: "keyboard" });
          }
          event.preventDefault();
        };
        const onFocusIn = (event: FocusEvent) => {
          const plane = surfaceOf(event.target);
          if (plane === null) return;
          if (isNode(event.relatedTarget) && plane.contains(event.relatedTarget)) {
            send(LiveCoreMessage.Focused());
            return;
          }
          const newest = clock.get().feed.points.at(-1);
          if (newest !== undefined) store.activate({ time: newest.time, source: "keyboard" });
        };
        const onFocusOut = (event: FocusEvent) => {
          const plane = surfaceOf(event.target);
          if (plane === null) return;
          if (isNode(event.relatedTarget) && plane.contains(event.relatedTarget)) return;
          // A window that loses focus keeps the option and its state, so the option it gives back exists.
          if (isElement(event.target) && hasFocus(event.target)) return;
          if (store.active()?.source === "keyboard") store.activate(null);
          send(LiveCoreMessage.Blurred());
        };

        const onMotion = (event: MediaQueryListEvent) =>
          send(LiveCoreMessage.ChangedMotion({ reduced: event.matches }));
        const sizes =
          view === null
            ? null
            : new view.ResizeObserver((entries) => {
                for (const entry of entries) {
                  if (entry.target !== plotElement()) continue;
                  const [size] = entry.contentBoxSize;
                  if (size !== undefined) observed = { width: size.inlineSize, height: size.blockSize };
                }
                measure();
                readScales();
                drawFrame();
              });
        // The loop runs only while some of the plot is in view, and starts 100 px before it scrolls in,
        // so its first visible frame is already the clock's.
        const seen =
          view === null
            ? null
            : new view.IntersectionObserver(
                (entries) => {
                  clock.setVisible(entries.some((entry) => entry.isIntersecting));
                },
                { rootMargin: "100px 0px" }
              );
        // A part added, dropped or renamed with no new render of the core draws before the browser
        // paints. The tick lists the frame writers keep under the grid and the axes, and every write
        // a frame makes, fall outside what it watches, so a frame costs it nothing.
        const parts =
          view === null
            ? null
            : new view.MutationObserver((records) => {
                // The table's rows, which a new feed renders after the draw, draw no part either, and a
                // record inside a chart nested in this one is that chart's own.
                const fromView = records.some((record) => {
                  const { target } = record;
                  if (!isElement(target) || !ownedBy(figure, target)) return false;
                  const table = target.closest('[data-slot="chart-table"]');
                  return (
                    !(record.type === "childList" && target.matches(TICK_LISTS)) &&
                    (table === null || !ownedBy(figure, table))
                  );
                });
                if (!fromView) return;
                scanned = scan();
                readScales();
                scanSizers();
                drawFrame();
              });
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            const listening = new AbortController();
            const options = { signal: listening.signal };
            query?.addEventListener("change", onMotion);
            if (query?.matches ?? false) send(LiveCoreMessage.ChangedMotion({ reduced: true }));
            frame.addEventListener("pointermove", onPointerMove, options);
            frame.addEventListener("pointerdown", onPointerDown, options);
            frame.addEventListener("pointerup", onPointerUp, options);
            frame.addEventListener("pointercancel", onPointerCancel, options);
            frame.addEventListener("pointerout", onPointerOut, options);
            frame.addEventListener("keydown", onKeyDown, options);
            frame.addEventListener("focusin", onFocusIn, options);
            frame.addEventListener("focusout", onFocusOut, options);
            parts?.observe(frame, {
              childList: true,
              subtree: true,
              attributeFilter: [LIVE_CURVE, LIVE_FORMAT, LIVE_SIZER],
            });
            const element = plotElement();
            if (element !== null) {
              sizes?.observe(element);
              seen?.observe(element);
            }
            draw(args, true);
            return { listening, unframe: clock.subscribe(onFrame), unstore: store.subscribe(onStore) };
          }),
          ({ listening, unframe, unstore }) =>
            Effect.sync(() => {
              unframe();
              unstore();
              listening.abort();
              query?.removeEventListener("change", onMotion);
              parts?.disconnect();
              sizes?.disconnect();
              seen?.disconnect();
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
