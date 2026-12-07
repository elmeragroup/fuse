// The artwork: icons, emoji, illustrations, and the drawings that define ids.
// Parity, looks and the other parity suites mount these fixtures from here.
import * as Schema from "effect/Schema";
import * as BrowserHost from "effect/ui/html/BrowserHost";
import * as Html from "effect/ui/html/Html";

import { PartyingFace } from "@elmeragroup/fuse-effect/emoji";
import * as Icons from "@elmeragroup/fuse-effect/icons";
import { FkasMeter } from "@elmeragroup/fuse-effect/illustrations";

import { mountEffect } from "../../../../../packages/fuse-effect/test/mount-core.ts";

/** The artwork the looks compare: Phosphor icons in each weight, a bespoke icon, a logo, a brand logo, an emoji and the illustration. */
const ArtworkFixture = Html.component({
  name: "ArtworkFixture",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div
      .attrs({
        "data-testid": "artwork",
        style: "display: flex; flex-wrap: wrap; gap: 8px; align-items: center",
      })
      .children(
        Icons.CaretDown(h, { weight: "regular", element: h.svg.class("size-6") }),
        Icons.CaretDown(h, { element: h.svg.class("size-6") }),
        Icons.CaretDown(h, { weight: "fill", element: h.svg.class("size-6") }),
        Icons.Check(h, { title: "Done", element: h.svg.class("size-6") }),
        Icons.ArrowRight(h, { mirrored: true, element: h.svg.class("size-6") }),
        Icons.Signing(h),
        Icons.GudbrandsdalEnergiLogo(h, { variant: "mark", element: h.svg.class("size-12") }),
        Icons.BrandLogo(h, { brand: "fkas", variant: "mark", element: h.span.class("size-10") }),
        PartyingFace(h, { label: "Party", element: h.svg.class("size-8") }),
        FkasMeter(h)
      ),
});

/**
 * Mounts the artwork the looks compare.
 *
 * @returns The container and `stop`.
 */
export const mountArtwork = (parent?: Element) =>
  mountEffect((container, key) => BrowserHost.mount(ArtworkFixture, {}, container, { key }), parent);

/** The drawings that define ids, each drawn once, optionally after a copy of each inside `display: none`. */
const DefsFixture = Html.component({
  name: "DefsFixture",
  props: Schema.Struct({ hiddenFirst: Schema.Boolean }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const drawings = (prefix: string) => [
      Icons.Contract(h, { key: `${prefix}contract` }),
      Icons.GudbrandsdalEnergiLogo(h, {
        variant: "mark",
        key: `${prefix}mark`,
        element: h.svg.class("size-12"),
      }),
      FkasMeter(h, { key: `${prefix}meter` }),
    ];
    return h.div.children(
      h.props.hiddenFirst ? h.div.attr("style", "display: none").children(...drawings("hidden-")) : null,
      h.div.attr("data-testid", "defs").children(...drawings(""))
    );
  },
});

/**
 * Mounts the drawings that define ids, after hidden copies of each when `hiddenFirst`.
 *
 * @returns The container and `stop`.
 */
export const mountDefs = (hiddenFirst: boolean, parent?: Element) =>
  mountEffect(
    (container, key) => BrowserHost.mount(DefsFixture, { hiddenFirst }, container, { key }),
    parent
  );
