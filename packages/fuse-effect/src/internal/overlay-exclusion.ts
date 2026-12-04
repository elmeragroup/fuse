import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import type * as View from "effect/ui/View";

const Scope = Schema.Struct({ excluded: Schema.Boolean, dismissing: Schema.Boolean });

/**
 * Marks content that must not open overlays: a SkeletonReveal's ghost, drawn from the last data or
 * a sample, and content on its way out. Its `view` closure returns the content. Exclusions nest, so
 * content inside an excluded scope stays excluded. Give each scope a `key`: a reveal draws one per
 * pane, and keyed scopes also keep two copies of the same content at distinct paths.
 *
 * `dismissing` marks content drawn anew in another place, as ListDetail draws its detail when the
 * layout changes: a Fuse dialog or sheet in it that the consumer's model still holds open draws nothing and
 * asks to close, as a React dialog that unmounts with its old place loses its open state.
 */
export const OverlayExclusion = Html.component({
  name: "FuseOverlayExclusion",
  props: Schema.Struct({ excluded: Schema.Boolean, dismissing: Schema.optional(Schema.Boolean) }),
  model: Schema.Struct({}),
  message: Schema.Never,
  shares: {
    value: ({ props, reads }) => ({
      excluded: props.excluded || reads.parent?.excluded === true,
      dismissing: props.dismissing === true || reads.parent?.dismissing === true,
    }),
    schema: Scope,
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
 * comes of it. The closure gets `excluded` and `dismissing`, both `false` with no scope above.
 */
export const OverlayExclusionReader = Html.component({
  name: "FuseOverlayExclusionReader",
  model: Schema.Struct({}),
  message: Schema.Never,
  reads: { scope: { owner: OverlayExclusion, optional: true } },
}).make({
  init: () => ({}),
  update: ($) => $.model,
  parts: (p) => ({
    excluded: p.reads.scope?.excluded === true,
    dismissing: p.reads.scope?.dismissing === true,
  }),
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

const DismissalEvents = UiSchema.TaggedEnum({ Dismissed: {} });

/**
 * Asks a dialog or a sheet drawn in a dismissing scope to close. It decides once, as it is created: a dialog
 * drawn open there sends `Dismissed`, and one opened later in the same place keeps its state. Draw
 * it keyed beside the dialog's parts, so it is created with them.
 */
export const OverlayDismissal = Html.component({
  name: "FuseOverlayDismissal",
  props: Schema.Struct({ open: Schema.Boolean, dismissing: Schema.Boolean }),
  model: Schema.Struct({}),
  message: Schema.Never,
  events: DismissalEvents,
}).make({
  init: ($) => {
    const step = $.set({});
    return $.props.open && $.props.dismissing ? step.emit(DismissalEvents.Dismissed()) : step;
  },
  update: ($) => $.model,
  parts: () => ({}),
});

/** A kit overlay's event handling, in either of the kit's forms. */
type CloseEmit<Msg, E extends { readonly _tag: string }> =
  | ((event: E) => Msg | undefined)
  | { readonly RequestedClose: (event: Extract<E, { _tag: "RequestedClose" }>) => Msg | undefined }
  | undefined;

/**
 * The consumer's message for an overlay `OverlayDismissal` closes, from its `RequestedClose`
 * handler.
 *
 * @template Msg - The consumer's message.
 * @template E - The overlay's kit events.
 * @param onEmit - The overlay's kit event handling.
 * @param close - The `RequestedClose` to send. Dialog and Sheet send the reason `focus-out`, the
 *   nearest of the kit's closed set: focus leaves the overlay for the place its content moved to.
 * @returns The consumer's message, or `undefined` when it ignores the event.
 */
export const dismissedOverlay = <Msg, E extends { readonly _tag: string }>(
  onEmit: CloseEmit<Msg, E>,
  close: Extract<E, { _tag: "RequestedClose" }>
): Msg | undefined => {
  if (onEmit === undefined) return undefined;
  return Predicate.isFunction(onEmit) ? onEmit(close) : onEmit.RequestedClose(close);
};
