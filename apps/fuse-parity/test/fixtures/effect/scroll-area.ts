// Fuse's ScrollArea for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { ScrollArea } from "@elmeragroup/fuse-effect/scroll-area";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const ScrollAreaFixtureProps = Schema.Struct({
  type: Schema.Literals(["hover", "always", "auto"]),
  orientation: Schema.Literals(["vertical", "horizontal"]),
  rows: Schema.Finite,
});

/** The scroll area fixture's props. */
export type ScrollAreaFixtureOptions = typeof ScrollAreaFixtureProps.Type;

/** A vertical area with an always-shown scrollbar over twenty rows. */
export const SCROLL_AREA_DEFAULTS: ScrollAreaFixtureOptions = {
  type: "always",
  orientation: "vertical",
  rows: 20,
};

/** The rows: a horizontal area draws them on one line, so they overflow sideways. */
export const scrollAreaRows = (rows: number): ReadonlyArray<string> =>
  Array.from({ length: rows }, (_, index) => `Release note ${String(index + 1)}`);

/** The area's box. Inline, so it holds in any sheet. */
export const SCROLL_AREA_BOX = "width:240px;height:128px;border:1px solid var(--border);border-radius:8px";

/** The content of a vertical area: the rows stacked. */
export const SCROLL_AREA_COLUMN = "padding:12px";

/** The content of a horizontal area: the rows on one line. */
export const SCROLL_AREA_ROW = "display:flex;gap:16px;padding:12px;white-space:nowrap";

/** A 240 by 128px Fuse scroll area, drawn by its `area` composite as React Fuse's Root draws it. */
const ScrollAreaFixture = Html.component({
  name: "ScrollAreaFixture",
  props: ScrollAreaFixtureProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    ScrollArea(h, {
      type: h.props.type,
      orientation: h.props.orientation,
      view: (area) =>
        area.area(
          h.div.attr("style", SCROLL_AREA_BOX),
          h.div
            .attr("style", h.props.orientation === "horizontal" ? SCROLL_AREA_ROW : SCROLL_AREA_COLUMN)
            .children(...scrollAreaRows(h.props.rows).map((row) => h.p.children(row)))
        ),
    }),
});

/**
 * Mounts a Fuse scroll area.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the area before the test ends.
 */
export const mountScrollArea = (options: ScrollAreaFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(ScrollAreaFixture, options, container, { key }), parent);
