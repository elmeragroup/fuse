// The figure's mount, which reads the parts snapshot from the descriptors the parts write.
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Stream from "effect/Stream";
import * as Mount from "effect/ui/Mount";

import { TOOLTIP_POSITIONER } from "@elmeragroup/fuse-core/components/chart/chart-tooltip-popup";
import { partSelector } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import { isElement, isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

import { watchHighlightedToggle } from "./chart-legend-highlight";
import { ChartCoreMessage } from "./chart-model";
import { EveryRender, PlotsSchema } from "./chart-mount-args";
import type { ChartParts } from "./chart-parts";
import {
  CURVE,
  describedElements,
  EMPHASIS,
  EMPHASIS_LABEL,
  KEY,
  LABELLED,
  MARKER_AT,
  NO_PARTS,
  OWNER,
  PART,
  REFERENCE,
  sameParts,
  scanParts,
  SUB,
} from "./chart-parts";
import { SLOT_FORMAT } from "./chart-slot-labels";

/**
 * The descriptor attributes a part writes, whose change the figure's observer reports: every one
 * the snapshot reads, so it stays true to the figure between measures.
 */
const DESCRIPTORS = [
  PART,
  KEY,
  OWNER,
  SUB,
  EMPHASIS,
  EMPHASIS_LABEL,
  CURVE,
  MARKER_AT,
  REFERENCE,
  LABELLED,
  SLOT_FORMAT,
  // An ActiveDot's variant, which changes its circles, and a Line's, which changes its stroke.
  "data-variant",
];

/** The tooltip's positioner and popup, whose arrival or removal changes the snapshot's popup. */
const TOOLTIP_NODES = `[data-slot="${TOOLTIP_POSITIONER["data-slot"]}"], ${partSelector("tooltip")}`;

/** Whether a node is, or holds, a descriptor element or the tooltip's positioner or popup. */
const describes = (node: Node): boolean =>
  isElement(node) &&
  (node.hasAttribute(PART) ||
    node.querySelector(`[${PART}]`) !== null ||
    node.matches(TOOLTIP_NODES) ||
    node.querySelector(TOOLTIP_NODES) !== null);

/** Whether a mutation can change the snapshot. */
const touches = (record: MutationRecord): boolean =>
  record.type === "attributes" ||
  Array.from(record.addedNodes).some(describes) ||
  Array.from(record.removedNodes).some(describes);

/**
 * Reads the parts snapshot from the figure, as React Fuse's parts register with their Root, and
 * sends `ChangedParts` when it changes by value. Every render of the core republishes the mount, so
 * a part a render adds or removes is scanned in the same flush, before the host commits: the mount
 * drains its observer with `takeRecords` and scans only when a record touches a descriptor, a bar's
 * own `class` or `style` changed, or a plot was measured anew, since a bar's spacing follows layout.
 * The observer's own callback scans a change outside a render, such as a child component's.
 */
export const TrackFigure = Mount.makeStream(
  "Fuse.Chart.TrackFigure",
  { args: { render: EveryRender, plots: PlotsSchema }, beforeCommit: true },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (node: unknown, args, changes) =>
    Stream.callback<ChartCoreMessage>((queue) => {
      if (!isHTMLElement(node)) return Effect.void;
      const figure = node;
      const send = (message: ChartCoreMessage) => {
        Queue.offerUnsafe(queue, message);
        // Wake the mount in this beforeCommit flush. The queue's scheduled release can run
        // after the browser paints the new series without its marks.
        Queue.flushUnsafe(queue);
      };
      const view = figure.ownerDocument.defaultView;
      let sent: ChartParts = NO_PARTS;
      let plots = args.plots;
      // Each bar and BarGroup element is watched itself for `class` and `style`, so the tween
      // writes on the marks inside it make no records.
      const watched = new WeakSet<Element>();
      let observer: MutationObserver | null = null;
      const scan = () => {
        const parts = scanParts(figure);
        for (const element of describedElements(figure)) {
          const part = element.getAttribute(PART);
          if ((part !== "bar" && part !== "bar-group") || watched.has(element)) continue;
          watched.add(element);
          observer?.observe(element, { attributes: true, attributeFilter: ["class", "style"] });
        }
        if (sameParts(sent, parts)) return;
        sent = parts;
        send(ChartCoreMessage.ChangedParts({ parts }));
      };
      observer =
        view === null
          ? null
          : new view.MutationObserver((records) => {
              if (records.some(touches)) scan();
            });
      const listening = new AbortController();
      const watchHighlight = watchHighlightedToggle(
        figure,
        () => send(ChartCoreMessage.Highlighted({ key: null })),
        listening.signal
      );
      const follow = (next: typeof args) => {
        watchHighlight();
        const records = observer?.takeRecords() ?? [];
        const measured = next.plots !== plots;
        plots = next.plots;
        if (measured || records.some(touches)) scan();
      };
      return Effect.acquireRelease(
        Effect.sync(() => {
          observer?.observe(figure, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: DESCRIPTORS,
          });
          scan();
        }).pipe(
          Effect.tap(() =>
            Effect.forkScoped(
              Stream.runForEach(changes, (next) => Effect.sync(() => follow(next))),
              { startImmediately: true }
            )
          )
        ),
        () =>
          Effect.sync(() => {
            observer?.disconnect();
            listening.abort();
          })
      );
    })
);
