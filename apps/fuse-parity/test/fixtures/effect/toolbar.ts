// Fuse's Toolbar for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Button } from "@elmeragroup/fuse-effect/button";
import { Popover } from "@elmeragroup/fuse-effect/popover";
import { ToggleGroup } from "@elmeragroup/fuse-effect/toggle-group";
import { Toolbar } from "@elmeragroup/fuse-effect/toolbar";
import { Tooltip } from "@elmeragroup/fuse-effect/tooltip";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const ToolbarFixtureProps = Schema.Struct({
  orientation: Schema.Literals(["horizontal", "vertical"]),
  disabled: Schema.Boolean,
});

/** The toolbar fixture's props. */
export type ToolbarFixtureOptions = typeof ToolbarFixtureProps.Type;

/** An enabled horizontal toolbar. */
export const TOOLBAR_DEFAULTS: ToolbarFixtureOptions = { orientation: "horizontal", disabled: false };

/**
 * A Fuse toolbar named "Editor": a "Format" group of two ghost Buttons, a separator, a bare
 * toolbar button, and a link.
 */
const ToolbarFixture = Html.component({
  name: "ToolbarFixture",
  props: ToolbarFixtureProps,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    Toolbar(h, {
      props: {
        items: [
          { value: "bold", group: "format" },
          { value: "italic", group: "format" },
          { value: "share" },
          { value: "help" },
        ],
        groups: [{ value: "format" }],
        orientation: h.props.orientation,
        disabled: h.props.disabled,
      },
      view: (toolbar) =>
        toolbar.root(h.div.attr("aria-label", "Editor")).children(
          toolbar.group({ element: h.div.attr("aria-label", "Format"), value: "format" }).children(
            Button(h, {
              element: toolbar.button({ element: h.button, value: "bold" }),
              variant: "ghost",
              size: "sm",
            }).children("Bold"),
            Button(h, {
              element: toolbar.button({ element: h.button, value: "italic" }),
              variant: "ghost",
              size: "sm",
            }).children("Italic")
          ),
          toolbar.separator(h.div),
          toolbar.button({ element: h.button, value: "share" }).children("Share"),
          toolbar.link({ element: h.a.attr("href", "#help"), value: "help" }).children("Help")
        ),
    }),
});

/**
 * Mounts a Fuse toolbar.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the toolbar before the test ends.
 */
export const mountToolbar = (options: ToolbarFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(ToolbarFixture, options, container, { key }), parent);

/**
 * A Fuse toolbar named "Editor" that composes other components, as React Fuse's suite does: an
 * alignment ToggleGroup, a separator, a Popover trigger and a Tooltip trigger, each closed.
 */
const ComposedToolbarFixture = Html.component({
  name: "ComposedToolbarFixture",
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    Toolbar(h, {
      props: { items: [{ value: "left" }, { value: "right" }, { value: "insert" }, { value: "clear" }] },
      view: (toolbar) =>
        toolbar.root(h.div.attr("aria-label", "Editor")).children(
          ToggleGroup(h, {
            props: { value: ["left"], items: [{ value: "left" }, { value: "right" }] },
            onEmit: { Toggled: () => undefined },
            view: (group) =>
              group
                .root(h.div.attr("aria-label", "Alignment"))
                .children(
                  (["left", "right"] as const).map((value) =>
                    group
                      .item({ element: toolbar.button({ element: h.button, value }), value })
                      .children(value === "left" ? "Left" : "Right")
                  )
                ),
          }),
          toolbar.separator(h.div),
          Popover(h, {
            props: { open: false },
            onEmit: {
              RequestedOpen: () => undefined,
              RequestedClose: () => undefined,
              Settled: () => undefined,
            },
            view: (parts) =>
              Button(h, {
                element: toolbar.button({ element: parts.trigger({ element: h.button }), value: "insert" }),
                variant: "ghost",
                size: "sm",
              }).children("Insert"),
          }),
          Tooltip(h, {
            props: { open: false },
            onEmit: { RequestedOpen: () => undefined, RequestedClose: () => undefined },
            view: (parts) =>
              h.span.children(
                parts
                  .trigger(
                    Button(h, {
                      element: toolbar.button({ element: h.button, value: "clear" }),
                      variant: "ghost",
                      size: "sm",
                    })
                  )
                  .children("Clear"),
                parts.content({}, "Clear formatting")
              ),
          })
        ),
    }),
});

/**
 * Mounts the Fuse toolbar that composes a ToggleGroup, a Popover trigger and a Tooltip trigger.
 *
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the toolbar before the test ends.
 */
export const mountComposedToolbar = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(ComposedToolbarFixture, {}, container, { key }), parent);
