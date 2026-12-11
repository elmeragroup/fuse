// The scatter Root's runtime, one mount on its frame: it measures the plot, glides the domains to
// fit new data, plays the entrance, and writes every coordinate the parts draw at, so the view never
// builds a path. A step of the active point writes the active dot, the option's place and the
// popup's, and no mark.
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as HtmlSubscription from "effect/ui/html/HtmlSubscription";
import * as Mount from "effect/ui/Mount";

import { createChartMotion } from "@elmeragroup/fuse-core/components/chart/chart-motion";
import { introFor } from "@elmeragroup/fuse-core/components/chart/chart-store";
import type { ChartConfig, ScatterCurve } from "@elmeragroup/fuse-core/components/chart/chart-types";
import { createDomainGlide } from "@elmeragroup/fuse-core/components/chart/layout/domain-glide";
import type {
  DomainGlide,
  ScatterDomains,
} from "@elmeragroup/fuse-core/components/chart/layout/domain-glide";
import { issueMessage, issueRecords } from "@elmeragroup/fuse-core/components/chart/layout/errors";
import { hairline, ruleAcross } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import type { ChartPlot, PlotBox } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { valueTop } from "@elmeragroup/fuse-core/components/chart/layout/plot-geometry";
import {
  dotCenter,
  dotDiameter,
  frameX,
  frameY,
  linePath,
  pointsPath,
  referenceInDomains,
} from "@elmeragroup/fuse-core/components/chart/layout/scatter-frame";
import type {
  ReferenceForm,
  ScatterFrame,
} from "@elmeragroup/fuse-core/components/chart/layout/scatter-frame";
import { pointOf, SCATTER_DATA_MESSAGES } from "@elmeragroup/fuse-core/components/chart/layout/scatter-model";
import type {
  ScatterIssue,
  ScatterModel,
} from "@elmeragroup/fuse-core/components/chart/layout/scatter-model";
import { domainShare } from "@elmeragroup/fuse-core/components/chart/layout/tick-fit";
import { ROOF_GAP } from "@elmeragroup/fuse-core/components/chart/layout/tooltip-place";
import {
  activeDotRadius,
  dotOf,
  markOf,
  scatterPaint,
} from "@elmeragroup/fuse-core/components/chart/scatter-chart-marks";
import type { ScatterMark } from "@elmeragroup/fuse-core/components/chart/scatter-chart-marks";
import { scatterGlides } from "@elmeragroup/fuse-core/components/chart/scatter-chart-store";
import { chartSurface, writeAttribute, writeStyle } from "@elmeragroup/fuse-core/dom/chart/chart-dom";
import { runEntrance } from "@elmeragroup/fuse-core/dom/chart/chart-entrance";
import { partSelector } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import { measureElement, samePlot } from "@elmeragroup/fuse-core/dom/chart/chart-plot-measure";
import type { LayoutSize } from "@elmeragroup/fuse-core/dom/chart/chart-plot-measure";
import { isElement, isHTMLElement, isSVGElement } from "@elmeragroup/fuse-core/dom/dom-node";

import { own as ownSchema } from "./chart-model";
import { motionHost } from "./chart-motion-host";
import { inChrome, ownedBy, ownElements, depthOf } from "./chart-own";
import { CHART_CURVES, curveIn } from "./chart-parts";
import { createWarnOnce } from "./chart-warnings";
import { createWrittenReader } from "./chart-written";
import { entranceStore } from "./polar-entrance";
import {
  SCATTER_CURVE,
  SCATTER_DOT,
  SCATTER_REFERENCE,
  SCATTER_SERIES_KEY,
  SCATTER_TICK,
  ScatterCoreMessage,
  ScatterMarks,
  ScatterModelSchema,
} from "./scatter-model";
import { createScatterTooltipPlacement } from "./scatter-tooltip-place";
import type { ScatterAnchor } from "./scatter-tooltip-place";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** What the scatter Root's mount draws from: the model, the entrance and the walk's points. */
export const DrawScatterArgs = Schema.Struct({
  /** The chart's own id, which names its surface. */
  chart: Schema.String,
  scatter: ScatterModelSchema,
  config: ownSchema<ChartConfig>("ChartConfig", (left, right) => left === right),
  /** Whether the figure asks for an entrance. */
  intro: Schema.Boolean,
  reduced: Schema.Boolean,
  phase: Schema.Literals(["waiting", "started"]),
  /** The active point in `scatter`'s ids, which the active dot marks, or null. */
  active: Schema.NullOr(Schema.Finite),
  /** The point the option names, which the option covers, or null. */
  place: Schema.NullOr(Schema.Finite),
  /** The point the popup rests on: the active one, or the one a closing popup holds. */
  tooltip: Schema.NullOr(Schema.Finite),
  /** Whether a closing popup still holds its point. */
  held: Schema.Boolean,
  /** The marks the core last heard of, which the scan compares against. */
  marks: ScatterMarks,
});
type DrawScatterArgs = typeof DrawScatterArgs.Type;

/** Each mounted Root's domain glide, by its figure, which the surface's pick reads the drawn domains from. */
const glides = new WeakMap<Element, DomainGlide>();

/**
 * The domains a Root's marks draw under now.
 *
 * @param figure - The Root's figure.
 * @param model - The model, whose own domains stand in before the Root's runtime mounts.
 * @returns The drawn domains.
 */
export const scatterDomainsOf = (figure: Element | null, model: ScatterModel): ScatterDomains =>
  (figure === null ? undefined : glides.get(figure)?.get()) ?? { x: model.x.domain, y: model.y.domain };

/** A scatter issue names its own row, so no slot maps to one. */
const NO_SLOT_ROWS: readonly number[] = [];

/** What a scatter issue says after the part, through its rule's message. */
const scatterMessage = (issue: ScatterIssue, count?: number): string =>
  issueMessage(SCATTER_DATA_MESSAGES[issue.rule], issue, NO_SLOT_ROWS, count);

/** Whether a domain holds a value, past a rounding error, as React Fuse's guides keep a tick. */
const within = (domain: readonly [number, number], value: number): boolean =>
  value >= Math.min(...domain) - 1e-9 && value <= Math.max(...domain) + 1e-9;

/** The curves a Line takes: every cartesian curve but `monotone-y`. */
const CURVES = CHART_CURVES.filter((curve): curve is ScatterCurve => curve !== "monotone-y");

/** A Line's curve, as its layer names it. */
const curveOf = (text: string | null): ScatterCurve => curveIn(CURVES, text, "linear");

/** A path a mark last wrote, and what it was built from. */
type Built = { readonly model: ScatterModel; readonly key: string };

/** Two coordinates in data values. */
const Pair = Schema.Tuple([Schema.Finite, Schema.Finite]);

/** A reference line's form as the view writes it: a value line, a slot line or a segment. */
const ReferenceFormJson = Schema.fromJsonString(
  Schema.Union([
    Schema.Struct({ y: Schema.Finite }),
    Schema.Struct({ x: Schema.Finite }),
    Schema.Struct({ from: Pair, to: Pair }),
  ])
);

/** A reference line's form, as the view wrote it. */
const formOf = createWrittenReader<ReferenceForm>(
  SCATTER_REFERENCE,
  Schema.decodeUnknownOption(ReferenceFormJson)
);

/**
 * Runs the scatter Root's runtime on its frame. The view draws the parts' elements, and after each
 * render this mount writes their coordinates before the browser paints: each series' path once per
 * model, plot box and drawn domains, so a hover or key step writes only what follows the active
 * point. It sends `Measured` once the plot is measured, `ChangedMarks` when the drawn series' marks
 * change, `Drew` once the entrance starts and `ClosedTooltip` once a closing popup's fade ends.
 */
export const DrawScatter = Mount.makeStream(
  "Fuse.ScatterChart.Draw",
  { args: DrawScatterArgs, beforeCommit: true },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (node: unknown, args, changes) =>
    Stream.callback<ScatterCoreMessage>((queue) =>
      Effect.gen(function* () {
        if (!isHTMLElement(node)) return;
        const frame = node;
        const figure = frame.parentElement;
        if (!isHTMLElement(figure)) return;
        const send = (message: ScatterCoreMessage) => {
          Queue.offerUnsafe(queue, message);
        };
        const doc = frame.ownerDocument;
        const view = doc.defaultView;
        const frames = yield* HtmlSubscription.AnimationFrames;
        const query = view?.matchMedia(REDUCED_MOTION) ?? null;
        const host = motionHost(frames);
        // The entrance's loop moves no mark. It only holds and releases the entrance's phase.
        const motion = createChartMotion(host, args.reduced);
        const store = entranceStore();
        const glide = createDomainGlide({ x: args.scatter.x.domain, y: args.scatter.y.domain }, host);
        let current: DrawScatterArgs = args;
        let plot: ChartPlot | null = null;
        let observed: LayoutSize | null = null;
        let drew = false;
        // Each mark's path and what it was built from, so a step that moves nothing rebuilds none.
        const built = new WeakMap<Element, Built>();
        // The layers that have drawn, which keep the `data-intro` of their first drawing.
        const introduced = new WeakSet<Element>();
        let marks: ScatterMarks = {};
        let entrance = false;

        /** The chart's own elements under a selector, not a nested chart's. */
        const own = (selector: string): Element[] => ownElements(figure, frame, selector);
        const plotElement = () => frame.querySelector(':scope > [data-slot="chart-plot"]');
        const surface = () => chartSurface(figure, current.chart);

        /** The frame the marks draw in now, or null before the plot is measured. */
        const frameNow = (): ScatterFrame | null => {
          if (plot === null) return null;
          const { x, y } = glide.get();
          return { box: plot.box, x, y };
        };

        /** A layer's first drawing writes its `data-intro`, which it keeps for its life. */
        const introduce = (layer: Element) => {
          if (introduced.has(layer)) return;
          introduced.add(layer);
          writeAttribute(layer, "data-intro", introFor(store.get().phase, "initial", entrance) ?? null);
        };

        /** The marks the drawn series' layers ask for, sent to the core when they change. */
        const scanMarks = (box: PlotBox | null) => {
          const entries: { readonly key: string; readonly mark: ScatterMark }[] = [];
          for (const layer of own(`[data-slot="chart-points"][${SCATTER_SERIES_KEY}]`)) {
            const key = layer.getAttribute(SCATTER_SERIES_KEY) ?? "";
            const nominal = Number(layer.getAttribute(SCATTER_DOT) ?? "0");
            const variant = layer.getAttribute("data-variant") === "quiet" ? "quiet" : "default";
            entries.push({
              key,
              mark: { kind: "points", diameter: box === null ? nominal : dotDiameter(box, nominal), variant },
            });
          }
          for (const layer of own(`${partSelector("line-series")}[${SCATTER_SERIES_KEY}]`)) {
            const key = layer.getAttribute(SCATTER_SERIES_KEY) ?? "";
            const look = layer.getAttribute("data-variant");
            const variant = look === "dashed" || look === "flowing" || look === "quiet" ? look : "default";
            entries.push({ key, mark: { kind: "line", variant } });
          }
          const next: Record<string, ScatterMark> = {};
          for (const { key } of entries) {
            const mark = markOf(entries, key);
            if (mark !== undefined) next[key] = mark;
          }
          marks = next;
          if (JSON.stringify(next) !== JSON.stringify(current.marks))
            send(ScatterCoreMessage.ChangedMarks({ marks: next }));
        };

        /** Writes one path when what it is built from changed. */
        const writePath = (path: Element, model: ScatterModel, key: string, build: () => string) => {
          const last = built.get(path);
          if (last?.model === model && last.key === key) return;
          built.set(path, { model, key });
          writeAttribute(path, "d", build());
        };

        /** Writes every coordinate that follows the plot and the drawn domains. */
        const drawGeometry = () => {
          const at = frameNow();
          if (at === null) return;
          const { scatter } = current;
          const { box } = at;
          const stamp = `${String(box.width)},${String(box.height)},${String(box.dpr)},${String(box.left)},${String(box.top)}|${at.x.join(",")}|${at.y.join(",")}`;
          for (const layer of own(`[data-slot="chart-points"][${SCATTER_SERIES_KEY}]`)) {
            const series = scatter.series.find(
              (entry) => entry.key === layer.getAttribute(SCATTER_SERIES_KEY)
            );
            const diameter = dotDiameter(box, Number(layer.getAttribute(SCATTER_DOT) ?? "0"));
            if (isHTMLElement(layer) || isSVGElement(layer))
              writeStyle(layer, "--_bleed", `${String(diameter / 2 + 1)}px`);
            const path = layer.querySelector('[data-slot="chart-points-path"]');
            if (path === null) continue;
            introduce(layer);
            writeAttribute(path, "stroke-width", diameter);
            writePath(path, scatter, `${stamp}|${String(diameter)}`, () =>
              series === undefined ? "" : pointsPath(at, series.xs, series.ys, diameter)
            );
          }
          for (const layer of own(`${partSelector("line-series")}[${SCATTER_SERIES_KEY}]`)) {
            const series = scatter.series.find(
              (entry) => entry.key === layer.getAttribute(SCATTER_SERIES_KEY)
            );
            const curve = curveOf(layer.getAttribute(SCATTER_CURVE));
            const path = layer.querySelector('[data-slot="chart-line"]');
            introduce(layer);
            if (path === null) continue;
            writePath(path, scatter, `${stamp}|${curve}`, () =>
              series === undefined ? "" : linePath(at, series.xs, series.ys, curve)
            );
          }
          const rule = `${String(hairline(box))}px`;
          for (const grid of own('[data-slot="chart-grid"]')) {
            if (isSVGElement(grid)) writeStyle(grid, "--_rule-width", rule);
          }
          for (const line of own(`[data-slot="chart-grid-line"][${SCATTER_TICK}]`)) {
            const value = Number(line.getAttribute(SCATTER_TICK));
            const valueAxis = line.getAttribute("data-axis") === "value";
            const domain = valueAxis ? at.y : at.x;
            if (isSVGElement(line)) writeStyle(line, "display", within(domain, value) ? null : "none");
            const placed = valueAxis
              ? ruleAcross(box, "horizontal", frameY(at, value))
              : ruleAcross(box, "vertical", frameX(at, value));
            writeAttribute(line, "x1", placed.x1);
            writeAttribute(line, "y1", placed.y1);
            writeAttribute(line, "x2", placed.x2);
            writeAttribute(line, "y2", placed.y2);
          }
          for (const tick of own(`[data-slot="chart-x-tick"][${SCATTER_TICK}]`)) {
            if (!isHTMLElement(tick)) continue;
            const share = domainShare(at.x, Number(tick.getAttribute(SCATTER_TICK)));
            writeStyle(tick, "--chart-at", String(share));
            writeStyle(tick, "display", share < -1e-9 || share > 1 + 1e-9 ? "none" : null);
          }
          for (const tick of own(`[data-slot="chart-y-tick"][${SCATTER_TICK}]`)) {
            if (!isHTMLElement(tick)) continue;
            const value = Number(tick.getAttribute(SCATTER_TICK));
            const share = domainShare(at.y, value);
            writeStyle(tick, "--chart-at", `${String(valueTop(at.y, value))}%`);
            writeStyle(tick, "display", share < -1e-9 || share > 1 + 1e-9 ? "none" : null);
          }
          for (const reference of own(`[data-slot="chart-reference-line"][${SCATTER_REFERENCE}]`)) {
            const form = formOf(reference);
            if (form === undefined || !isHTMLElement(reference)) continue;
            const part = referenceInDomains(form, at);
            const end = part?.[1];
            const axis = form.y !== undefined ? "value" : form.x !== undefined ? "slot" : "segment";
            const share =
              axis === "value" ? 1 : domainShare(at.x, axis === "slot" ? (form.x ?? 0) : (end?.[0] ?? 0));
            const top =
              axis === "slot"
                ? share * 100
                : valueTop(at.y, axis === "value" ? (form.y ?? 0) : (end?.[1] ?? 0));
            writeAttribute(reference, "data-outside", part === null ? "" : null);
            writeStyle(reference, "--chart-at", `${String(top)}%`);
            writeStyle(reference, "--chart-x", String(share));
            const layer = reference.querySelector(":scope > svg");
            if (isSVGElement(layer)) writeStyle(layer, "--_rule-width", rule);
            const line = reference.querySelector('[data-slot="chart-reference-rule"]');
            if (!isSVGElement(line)) continue;
            // A line outside the drawn domains draws nothing, as React Fuse leaves its rule out.
            writeStyle(line, "display", part === null ? "none" : null);
            if (part === null) continue;
            const [[ax, ay], [bx, by]] = part;
            const placed =
              axis === "value"
                ? ruleAcross(box, "horizontal", frameY(at, ay))
                : axis === "slot"
                  ? ruleAcross(box, "vertical", frameX(at, ax))
                  : { x1: frameX(at, ax), y1: frameY(at, ay), x2: frameX(at, bx), y2: frameY(at, by) };
            writeAttribute(line, "x1", placed.x1);
            writeAttribute(line, "y1", placed.y1);
            writeAttribute(line, "x2", placed.x2);
            writeAttribute(line, "y2", placed.y2);
          }
        };

        /** The diameter of the dots a point draws as, or 0 for a line. */
        const diameterOf = (key: string) => dotOf(marks[key]);

        /** Writes what follows the active point and the place: the active dot and the option. */
        const drawActive = () => {
          const at = frameNow();
          const { scatter, active, place } = current;
          for (const layer of own(partSelector("active-dot"))) {
            if (!isSVGElement(layer)) continue;
            const circle = layer.querySelector('[data-slot="chart-dot"]');
            if (at === null || circle === null || active === null || active >= scatter.count) {
              writeAttribute(layer, "data-value", null);
              continue;
            }
            const point = pointOf(scatter, active);
            const diameter = diameterOf(point.key);
            const variant = layer.getAttribute("data-variant") === "dot" ? "dot" : "ring";
            const radius = activeDotRadius(variant, diameter);
            const center = dotCenter(at, point.x, point.y, diameter);
            writeAttribute(circle, "cx", center.x);
            writeAttribute(circle, "cy", center.y);
            writeAttribute(circle, "r", radius);
            writeAttribute(layer, "data-series", point.seriesIndex);
            writeStyle(layer, "--chart-series", String(point.seriesIndex));
            writeStyle(layer, "--chart-series-paint", scatterPaint(current.config, point.key));
            // The layer clips at the plot, past it by the ring's radius, half its 2 px stroke and a
            // pixel of snap.
            writeStyle(layer, "--_bleed", `${String(radius + 2)}px`);
            writeAttribute(layer, "data-value", "");
          }
          const center =
            at === null || place === null || place >= scatter.count
              ? null
              : (() => {
                  const point = pointOf(scatter, place);
                  return dotCenter(at, point.x, point.y, 0);
                })();
          for (const option of own('[data-slot="chart-scatter-option"]')) {
            if (!isHTMLElement(option)) continue;
            writeStyle(option, "--chart-option-x", center === null ? null : `${String(center.x)}px`);
            writeStyle(option, "--chart-option-y", center === null ? null : `${String(center.y)}px`);
          }
        };

        /** The popup's anchor: the shown point and the gap around it, in viewport pixels. */
        const anchor = (): ScatterAnchor | null => {
          const at = frameNow();
          const { scatter, tooltip } = current;
          const plane = surface();
          if (at === null || tooltip === null || tooltip >= scatter.count || plane === null) return null;
          const point = pointOf(scatter, tooltip);
          const diameter = diameterOf(point.key);
          const center = dotCenter(at, point.x, point.y, diameter);
          const rect = plane.getBoundingClientRect();
          const { box } = at;
          const scaleX = box.width === 0 ? 1 : rect.width / box.width;
          const scaleY = box.height === 0 ? 1 : rect.height / box.height;
          // The anchor spans the point and the gap above it, so the popup rests clear of the point.
          const reach = diameter / 2 + ROOF_GAP;
          return {
            x: rect.left + center.x * scaleX,
            y: rect.top + (center.y - reach) * scaleY,
            height: 2 * reach * scaleY,
          };
        };
        const tooltip = createScatterTooltipPlacement(figure, host, anchor, () =>
          send(ScatterCoreMessage.ClosedTooltip())
        );

        const measure = () => {
          const element = plotElement();
          if (!isHTMLElement(element)) return;
          const next = measureElement(element, observed);
          if (samePlot(plot, next)) return;
          const first = plot === null;
          plot = next;
          if (first) send(ScatterCoreMessage.Measured({ measured: true }));
        };

        const watchPhase = () => {
          if (store.get().phase !== "started" || drew) return;
          drew = true;
          send(ScatterCoreMessage.Drew());
        };
        const unwatch = store.subscribe(watchPhase);
        let stopEntrance: () => void = () => undefined;
        const watchEntrance = (first: boolean) => {
          const wanted = current.intro && !current.reduced;
          if (wanted === entrance && !first) return;
          entrance = wanted;
          stopEntrance();
          const element = plotElement();
          if (!isHTMLElement(element)) return;
          stopEntrance = runEntrance(store, motion, figure, element, wanted);
        };

        // Each data rule the rows broke warns once, as React Fuse's Root warns in every build.
        const warnOnce = createWarnOnce();
        const warn = (model: ScatterModel) =>
          warnOnce(issueRecords("ScatterChart.Root", model.issues, scatterMessage));

        const redraw = () => {
          drawGeometry();
          drawActive();
          tooltip.sync(current.held);
        };

        const draw = (next: DrawScatterArgs, first: boolean) => {
          const previous = current;
          current = next;
          if (first || next.scatter !== previous.scatter) warn(next.scatter);
          if (!first && next.scatter !== previous.scatter)
            send(ScatterCoreMessage.Carried({ model: next.scatter }));
          if (first || next.reduced !== previous.reduced) motion.setReduced(next.reduced);
          watchEntrance(first);
          writeAttribute(figure, "data-chart-depth", depthOf(figure));
          const domains: ScatterDomains = { x: next.scatter.x.domain, y: next.scatter.y.domain };
          if (!first && next.scatter !== previous.scatter) {
            // A data update glides the domains to fit, from where they draw, once the chart has entered.
            const how = scatterGlides(previous.scatter, next.scatter, {
              reduced: next.reduced,
              started: store.get().phase === "started",
            });
            glide.to(domains, how ? "glide" : "snap");
          } else if (!first && next.reduced !== previous.reduced) glide.to(domains, "snap");
          measure();
          scanMarks(plot?.box ?? null);
          redraw();
          // The draw read every part the render wrote, so their records would only draw it again.
          parts?.takeRecords();
        };

        const onMotion = (event: MediaQueryListEvent) =>
          send(ScatterCoreMessage.ChangedMotion({ reduced: event.matches }));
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
                redraw();
              });
        // A part added or dropped with no new render of the core, or a layer that names another
        // series, size, curve or form, draws again before the browser paints.
        const parts =
          view === null
            ? null
            : new view.MutationObserver((records) => {
                // The surface's options and the tooltip's text change on every step, and draw nothing,
                // and a record inside a chart nested in this one is that chart's own.
                const drawn = (target: Node) =>
                  isElement(target) && ownedBy(figure, target) && !inChrome(figure, target);
                if (!records.some((record) => drawn(record.target))) return;
                scanMarks(plot?.box ?? null);
                redraw();
              });
        // Each frame of a glide moves the points, so the pinned point's popup follows its ring.
        const unglide = glide.subscribe(() => {
          drawGeometry();
          drawActive();
          tooltip.follow();
        });

        yield* Effect.acquireRelease(
          Effect.sync(() => {
            glides.set(figure, glide);
            query?.addEventListener("change", onMotion);
            if ((query?.matches ?? false) !== args.reduced)
              send(ScatterCoreMessage.ChangedMotion({ reduced: query?.matches ?? false }));
            parts?.observe(frame, {
              childList: true,
              subtree: true,
              attributeFilter: [
                SCATTER_SERIES_KEY,
                SCATTER_DOT,
                SCATTER_CURVE,
                SCATTER_REFERENCE,
                SCATTER_TICK,
                "data-variant",
              ],
            });
            const element = plotElement();
            if (element !== null) sizes?.observe(element);
            draw(args, true);
            watchPhase();
          }),
          () =>
            Effect.sync(() => {
              if (glides.get(figure) === glide) glides.delete(figure);
              stopEntrance();
              unwatch();
              unglide();
              glide.stop();
              query?.removeEventListener("change", onMotion);
              parts?.disconnect();
              sizes?.disconnect();
              tooltip.dispose();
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
