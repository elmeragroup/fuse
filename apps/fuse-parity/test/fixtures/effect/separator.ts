// Fuse's Separator for Effect UI, for parity and looks.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { Separator } from "@elmeragroup/fuse-effect/separator";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

const SeparatorFixtureProps = Schema.Struct({ orientation: Schema.Literals(["horizontal", "vertical"]) });

/** The separator fixture's props. */
export type SeparatorFixtureOptions = typeof SeparatorFixtureProps.Type;

/**
 * The box the separator sits in, written as inline styles by both renderers: a 96px column for a
 * horizontal line, which stretches to its width, and a 32px-tall row for a vertical one, which
 * stretches to its height.
 *
 * @param orientation - The separator's orientation.
 * @returns The box's inline style.
 */
export const separatorBox = (orientation: SeparatorFixtureOptions["orientation"]): string =>
  orientation === "vertical"
    ? "display:flex;height:32px;gap:8px;padding:8px"
    : "display:flex;flex-direction:column;width:96px;gap:8px;padding:8px";

/** A Fuse separator between two words, in the box. */
const SeparatorFixture = Html.component({
  name: "SeparatorFixture",
  props: SeparatorFixtureProps,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    h.div
      .attr("style", separatorBox(h.props.orientation))
      .children(
        h.span.children("Docs"),
        Separator(h, { props: { orientation: h.props.orientation } }),
        h.span.children("Blog")
      ),
});

/**
 * Mounts a Fuse separator.
 *
 * @param options - The fixture's props.
 * @param parent - Where the container goes, the body when left out.
 * @returns The container and `stop`, which unmounts the separator before the test ends.
 */
export const mountSeparator = (options: SeparatorFixtureOptions, parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(SeparatorFixture, options, container, { key }), parent);
