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
 * `dismissing` marks content about to leave for another place, as ListDetail marks its departing
 * detail for one frame when the layout changes: a Fuse dialog or sheet open in it asks to close, as
 * a React dialog that unmounts with its old place loses its open state. Every overlay mounted in the
 * scope, a dialog nested in another one included, asks in the flush that marks it, through
 * `OverlayDismissal`. Content that is excluded is never dismissing, so a dialog drawn there asks
 * nothing.
 */
export const OverlayExclusion = Html.component({
  name: "FuseOverlayExclusion",
  props: Schema.Struct({ excluded: Schema.Boolean, dismissing: Schema.optional(Schema.Boolean) }),
  model: Schema.Struct({}),
  message: Schema.Never,
  shares: {
    // Exclusion wins: an overlay in excluded content never opened, so it has nothing to close, and
    // a live copy of it elsewhere asks once for both.
    value: ({ props, reads }) => {
      const excluded = props.excluded || reads.parent?.excluded === true;
      return {
        excluded,
        dismissing: !excluded && (props.dismissing === true || reads.parent?.dismissing === true),
      };
    },
    schema: Scope,
  },
  reads: { parent: { owner: "self", optional: true } },
}).make({
  init: () => ({}),
  update: ($) => $.model,
  parts: () => ({}),
});

/**
 * Makes the reader of the nearest `OverlayExclusion` above it for one overlay family, for a Fuse
 * overlay that draws its portal or its top-layer parts. Inside an excluded scope the overlay draws
 * no portal, popover or backdrop, so no popup, focus move, scroll lock or inert page comes of it.
 * The closure gets `excluded`, `false` with no scope above. Each family makes its own, once at
 * module scope, as `makeLocaleReader` explains.
 *
 * @param family - The family's name, in PascalCase, starting with its module's name.
 * @returns The family's reader component.
 */
export const makeOverlayExclusionReader = <const Family extends string>(family: Family) =>
  Html.component({
    name: `Fuse${family}OverlayExclusionReader`,
    model: Schema.Struct({}),
    message: Schema.Never,
    reads: { scope: { owner: OverlayExclusion, optional: true } },
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    parts: (p) => ({
      excluded: p.reads.scope?.excluded === true,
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
 * A kit top-layer part for an overlay inside an excluded scope: a positioner, or a backdrop a
 * consumer draws beside the popup. Each is a manual popover the kit shows while its overlay is
 * open, and a positioner may lock the page's scroll and hide the content outside it. Here it is the
 * consumer's element, hidden and without the kit's part, so no popover shows and no mount starts.
 *
 * @param element - The consumer's builder.
 * @returns The builder, hidden.
 */
export const excludedLayer = <B extends View.PartTarget<"div">>(element: B): ReturnType<B["attr"]> => {
  // SAFETY: a builder's `attr` returns its own chain type, which `ReturnType<B["attr"]>` names; the
  // structural `PartTarget` types it as `any`, as the kit's own parts return it.
  const hidden = element.attr("hidden", "") as ReturnType<B["attr"]>;
  return hidden;
};

const DismissalEvents = UiSchema.TaggedEnum({ Dismissed: {} });
const DismissalMessage = UiSchema.TaggedEnum({ Dismiss: {} });

/**
 * Asks a dialog or a sheet to close when the scope it is mounted in starts dismissing: it sends
 * `Dismissed` once if the overlay is open then. An overlay that opens while the scope is dismissing,
 * or is drawn after it stops, keeps its state. Draw it keyed beside the dialog's parts, so it lives
 * as long as they do.
 *
 * It reads the scope with `onChange`, so the runtime sends `Dismiss` to every overlay mounted in the
 * scope in one loop, inside the flush whose render marked the scope, before the host commits. A
 * closed kit overlay keeps its portal until its exit transition ends, which a later task reports, so
 * a dialog nested in an overlay that closes earlier in that loop is still mounted when its turn
 * comes. A departing ListDetail detail leaves on a later frame, so every overlay in it has asked by
 * then.
 */
export const OverlayDismissal = Html.component({
  name: "FuseOverlayDismissal",
  props: Schema.Struct({ open: Schema.Boolean }),
  model: Schema.Struct({}),
  message: DismissalMessage,
  events: DismissalEvents,
  reads: {
    scope: {
      owner: OverlayExclusion,
      optional: true,
      onChange: (scope) => (scope.dismissing ? DismissalMessage.Dismiss() : undefined),
    },
  },
}).make({
  init: () => ({}),
  // The runtime renders the models above first, so `open` is the consumer's current state.
  update: { Dismiss: ($) => ($.props.open ? $.emit(DismissalEvents.Dismissed()) : $.model) },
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
