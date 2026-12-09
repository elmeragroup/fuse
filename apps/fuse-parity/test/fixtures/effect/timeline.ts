// Fuse's Timeline for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Check } from "@elmeragroup/fuse-effect/icons";
import { Timeline } from "@elmeragroup/fuse-effect/timeline";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const TimelineFixtureProps = Schema.Struct({
  layout: Schema.Literals(["vertical", "alternate", "horizontal"]),
  indicatorSize: Schema.Literals(["dot", "md", "lg"]),
  badges: Schema.Boolean,
});

/** The timeline fixture's props. */
export type TimelineFixtureOptions = typeof TimelineFixtureProps.Type;

/** A vertical list with medium marks and no badges. */
export const TIMELINE_DEFAULTS: TimelineFixtureOptions = {
  layout: "vertical",
  indicatorSize: "md",
  badges: false,
};

/** The badge row each event leads with when the fixture draws badges: a filled and a soft badge at both sizes. */
export const TIMELINE_BADGES = [
  { label: "Start product", variant: "info", size: "sm" },
  { label: "Spot", variant: "soft-info", size: "default" },
] as const;

/** The events both renderers draw, each in a status, one with a custom mark and one without a rail mark. */
export const TIMELINE_EVENTS = [
  { id: "ordered", title: "Ordered", date: "2026-10-01", status: "complete", mark: "default" },
  { id: "shipped", title: "Shipped", date: "2026-10-03", status: "current", mark: "default" },
  { id: "failed", title: "Delivery failed", date: "2026-10-05", status: "error", mark: "custom" },
  { id: "delivered", title: "Delivered", date: "2026-10-07", status: "upcoming", mark: "none" },
] as const;

/**
 * A timeline of an order's events, with an opposite date and a description on each, in a box of
 * whole-pixel height, set inline so the standalone sheet keeps it too: looks stacks its two
 * columns, so a fractional height would start the second on a half pixel.
 */
const TimelineFixture = Html.component({
  name: "TimelineFixture",
  props: TimelineFixtureProps,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div
      .class("w-[40rem]")
      .attr("style", "height: 32rem")
      .children(
        Timeline(h, {
          layout: h.props.layout,
          indicatorSize: h.props.indicatorSize,
          view: (list) =>
            list.root(h.ol).children(
              TIMELINE_EVENTS.map((event) =>
                list
                  .item(h.li, { status: event.status })
                  .key(event.id)
                  .children(
                    list
                      .opposite(h.div)
                      .children(list.time(h.time, { date: event.date }).children(event.date)),
                    event.mark === "default"
                      ? list.indicator(h.div)
                      : event.mark === "custom"
                        ? list.indicator(h.div, { children: list.mark(h.span).children(Check(h)) })
                        : list.indicator(h.div, { empty: true }),
                    list
                      .content(h.div)
                      .children(
                        h.props.badges
                          ? list
                              .badges(h.div)
                              .children(
                                TIMELINE_BADGES.map((badge) =>
                                  list
                                    .badge(h.span, { variant: badge.variant, size: badge.size })
                                    .key(badge.label)
                                    .children(badge.label)
                                )
                              )
                          : null,
                        list.title(h.h3).children(event.title),
                        list.description(h.div).children(`The order was ${event.title.toLowerCase()}.`)
                      )
                  )
              )
            ),
        })
      ),
});

/**
 * Mounts a Fuse timeline.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the list before the test ends.
 */
export const mountTimeline = (options: TimelineFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(TimelineFixture, options, container, { key }), parent);
