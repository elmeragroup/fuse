/**
 * The renderers of the `timeline-list` and `timeline-list-links` sets: the real Fuse `Timeline`
 * holding the docs default demo's three events, or the links demo's two, each an Item of an
 * Indicator with its default mark and a Content, in a host as wide as the kit's preview width.
 *
 * Node cannot load Fuse's TSX source, so this module imports the Fuse build. `cell-renderers.ts`
 * imports this module only after the run found the build.
 */

import { createElement } from "react";

import { Timeline } from "../../../fuse/dist/timeline.js";
import { TIMELINE_EVENTS, TIMELINE_LINK_EVENTS, TIMELINE_PREVIEW_WIDTH } from "../components/timeline-kit.ts";
import type { CellRendering } from "./cell-renderers.ts";

/** The `timeline` cell: the default demo's list. */
export const timeline: CellRendering = {
  element: () =>
    createElement(
      "div",
      { style: { width: `${TIMELINE_PREVIEW_WIDTH}px` } },
      createElement(
        Timeline.Root,
        null,
        ...TIMELINE_EVENTS.map((event) =>
          createElement(
            Timeline.Item,
            { key: event.date },
            createElement(Timeline.Indicator),
            createElement(
              Timeline.Content,
              null,
              createElement(Timeline.Title, null, event.title),
              createElement(Timeline.Time, { date: event.date }, event.time),
              createElement(Timeline.Description, null, event.description)
            )
          )
        )
      )
    ),
};

/** The `timeline-list-links` cell: the links demo's list, each description ending in its link. */
export const timelineLinks: CellRendering = {
  element: () =>
    createElement(
      "div",
      { style: { width: `${TIMELINE_PREVIEW_WIDTH}px` } },
      createElement(
        Timeline.Root,
        null,
        ...TIMELINE_LINK_EVENTS.map((event) =>
          createElement(
            Timeline.Item,
            { key: event.date },
            createElement(Timeline.Indicator),
            createElement(
              Timeline.Content,
              null,
              createElement(Timeline.Title, null, event.title),
              createElement(Timeline.Time, { date: event.date }, event.time),
              createElement(
                Timeline.Description,
                null,
                event.description,
                " ",
                createElement("a", { href: event.link.href, className: "underline" }, event.link.text)
              )
            )
          )
        )
      )
    ),
};
