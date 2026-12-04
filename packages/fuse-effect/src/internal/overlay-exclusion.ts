import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import type * as View from "effect/ui/View";

const Excluded = Schema.Struct({ excluded: Schema.Boolean });

/**
 * Marks content that must not open overlays: a SkeletonReveal's ghost, drawn from the last data or
 * a sample, and content on its way out. Its `view` closure returns the content. Exclusions nest, so
 * content inside an excluded scope stays excluded. Give each scope a `key`: a reveal draws one per
 * pane, and keyed scopes also keep two copies of the same content at distinct paths.
 */
export const OverlayExclusion = Html.component({
  name: "FuseOverlayExclusion",
  props: Excluded,
  model: Schema.Struct({}),
  message: Schema.Never,
  shares: {
    value: ({ props, reads }) => ({ excluded: props.excluded || reads.parent?.excluded === true }),
    schema: Excluded,
  },
  reads: { parent: { owner: "self", optional: true } },
}).make({
  init: () => ({}),
  update: ($) => $.model,
  parts: () => ({}),
});

/**
 * Reads the nearest `OverlayExclusion` above it, for a Fuse overlay that draws its portal. Inside an
 * excluded scope the overlay draws no portal, so no popup, focus move, scroll lock or inert page
 * comes of it. The closure gets `excluded`, `false` with no scope above.
 */
export const OverlayExclusionReader = Html.component({
  name: "FuseOverlayExclusionReader",
  model: Schema.Struct({}),
  message: Schema.Never,
  reads: { scope: { owner: OverlayExclusion, optional: true } },
}).make({
  init: () => ({}),
  update: ($) => $.model,
  parts: (p) => ({ excluded: p.reads.scope?.excluded === true }),
});

/**
 * A kit portal part for an overlay inside an excluded scope: it draws nothing, as the kit's portal
 * does while its overlay is closed.
 *
 * @param _element - The consumer's builder, which it drops.
 * @returns `undefined`.
 */
export const excludedPortal = <B extends View.PartTarget<"div">>(_element: B): undefined => undefined;

/**
 * A kit positioner part for an overlay inside an excluded scope, where the positioner is the
 * top-layer element: the consumer's element, hidden and without the kit's part, so no popover
 * shows and no tracking mount starts.
 *
 * @param element - The consumer's builder.
 * @returns The builder, hidden.
 */
export const excludedPositioner = <B extends View.PartTarget<"div">>(element: B): ReturnType<B["attr"]> => {
  // SAFETY: a builder's `attr` returns its own chain type, which `ReturnType<B["attr"]>` names; the
  // structural `PartTarget` types it as `any`, as the kit's own parts return it.
  const hidden = element.attr("hidden", "") as ReturnType<B["attr"]>;
  return hidden;
};
