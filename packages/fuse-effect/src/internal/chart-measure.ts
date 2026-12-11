// The plot's measure, and the table's focus when it is shown: the chart's two small mounts.
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Mount from "effect/ui/Mount";

import type { ChartPlot } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import { reassess } from "@elmeragroup/fuse-core/dom/chart/chart-entrance";
import { measureElement, samePlot } from "@elmeragroup/fuse-core/dom/chart/chart-plot-measure";
import type { LayoutSize } from "@elmeragroup/fuse-core/dom/chart/chart-plot-measure";
import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

import { ChartCoreMessage } from "./chart-model";
import { EveryRender } from "./chart-mount-args";

/**
 * Moves focus to the table when it is shown, as React Fuse's table disclosure does, so a keyboard
 * can scroll a table wider than its box. Hiding it leaves focus where the press put it.
 */
export const FocusTable = Mount.makeStream(
  "Fuse.Chart.FocusTable",
  { args: { shown: Schema.Boolean } },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (node: unknown, args, changes) =>
    Stream.callback<never>(() => {
      if (!isHTMLElement(node)) return Effect.void;
      let shown = args.shown;
      return Effect.forkScoped(
        Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            if (next.shown && !shown) node.focus();
            shown = next.shown;
          })
        ),
        { startImmediately: true }
      );
    })
);

/**
 * Measures one plot, Root's or a Panel's, as React Fuse's `useMeasuredPlot` does: in the commit
 * that mounts it, again in every render of the core, as React Fuse's plot probe does, when the
 * plot or the page resizes, and once the page's fonts load. It sends `Measured` only for a new
 * measurement, so its own message settles in one more render.
 */
export const Measure = Mount.makeStream(
  "Fuse.Chart.Measure",
  { args: { owner: Schema.String, render: EveryRender }, beforeCommit: true },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (node: unknown, args, changes) =>
    Stream.callback<ChartCoreMessage>((queue) => {
      if (!isHTMLElement(node)) return Effect.void;
      const plot = node;
      const send = (message: ChartCoreMessage) => {
        Queue.offerUnsafe(queue, message);
      };
      const doc = plot.ownerDocument;
      const view = doc.defaultView;
      let owner = args.owner;
      let observed: LayoutSize | null = null;
      let last: ChartPlot | null = null;
      let live = true;
      const measure = () => {
        const next = measureElement(plot, observed);
        if (samePlot(last, next)) return;
        last = next;
        send(ChartCoreMessage.Measured({ owner, plot: next }));
      };
      const observer =
        view === null
          ? null
          : new view.ResizeObserver((entries) => {
              for (const entry of entries) {
                if (entry.target !== plot) continue;
                const [box] = entry.contentBoxSize;
                if (box !== undefined) observed = { width: box.inlineSize, height: box.blockSize };
              }
              measure();
              // A plot or the page that changes size can show more of a plot whose entrance waits.
              reassess();
            });
      return Effect.acquireRelease(
        Effect.sync(() => {
          observer?.observe(plot);
          observer?.observe(doc.documentElement);
          measure();
          // A web font that loads after the first paint moves the text above the plot.
          void doc.fonts.ready.then(() => {
            if (!live || observer === null) return;
            observer.unobserve(plot);
            observer.observe(plot);
          });
        }).pipe(
          Effect.tap(() =>
            Effect.forkScoped(
              Stream.runForEach(changes, (next) =>
                Effect.sync(() => {
                  owner = next.owner;
                  measure();
                })
              ),
              { startImmediately: true }
            )
          )
        ),
        () =>
          Effect.sync(() => {
            live = false;
            observer?.disconnect();
          })
      );
    })
);
