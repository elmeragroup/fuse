import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Html from "effect/ui/html/Html";
import * as HtmlSubscription from "effect/ui/html/HtmlSubscription";
import { DrawerDismissReason } from "effect/ui/kit";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";

import { watchMenuBadgeRoom } from "@elmeragroup/fuse-core/dom/sidebar-badge-room";
import {
  SIDEBAR_COOKIE_MAX_AGE,
  SIDEBAR_COOKIE_NAME,
  isSidebarShortcut,
} from "@elmeragroup/fuse-core/dom/sidebar-shortcut";

import { elementMount } from "./element-mount";
import { OverlayExclusion } from "./overlay-exclusion";

/**
 * The complement of Tailwind's `md:` (`width >= 48rem`), as React Fuse's viewport probe reads it.
 * Both sides use rem, so no fractional width leaves a gap where neither matches.
 */
const MOBILE_MEDIA_QUERY = "(width < 48rem)";

/** What bounds a Sidebar: the page, or the consumer's container. */
export const SidebarBounds = Schema.Literals(["page", "container"]);

/** What bounds a Sidebar: the page, or the consumer's container. */
export type SidebarBounds = typeof SidebarBounds.Type;

/**
 * The Sidebar's props. The consumer's model owns both open states and the open tooltip.
 *
 * - `open`: whether the desktop rail is expanded.
 * - `openMobile`: whether the Sheet the rail becomes below 768px is open.
 * - `tooltip`: the `key` of the collapsed rail's row whose tooltip shows, or `null`, the value
 *   `ToggledTooltip` asks for. Without it no row's tooltip shows.
 * - `bounds`: `page` when left out. See `Sidebar`.
 */
export const SidebarProps = Schema.Struct({
  open: Schema.Boolean,
  openMobile: Schema.Boolean,
  tooltip: Schema.optional(Schema.NullOr(Schema.String)),
  bounds: Schema.optional(SidebarBounds),
});

/** The Sidebar's props. */
export type SidebarProps = typeof SidebarProps.Type;

/** Why the Sidebar asks to toggle: a press on the trigger or the rail, or ⌘B or Ctrl+B. */
export const SidebarToggleReason = Schema.Literals(["trigger-press", "rail-press", "shortcut"]);

/** Why the Sidebar asks to toggle. */
export type SidebarToggleReason = typeof SidebarToggleReason.Type;

/**
 * `Toggled` asks for the desktop rail's `open`, and `ToggledMobile` for the phone Sheet's
 * `openMobile`, with the reason: a toggle, or one of the kit Drawer's dismissals. `ToggledTooltip`
 * asks for `tooltip`: a row's key when its tooltip asks to open, and `null` when it asks to close,
 * when the rail expands, or when the viewport crosses 768px in either direction. Store each value
 * and pass it back as the prop.
 */
export const SidebarEvents = UiSchema.TaggedEnum({
  Toggled: { open: Schema.Boolean, reason: SidebarToggleReason },
  ToggledMobile: { open: Schema.Boolean, reason: Schema.Union([SidebarToggleReason, DrawerDismissReason]) },
  ToggledTooltip: { key: Schema.NullOr(Schema.String) },
});

/** What a Sidebar emits. */
export type SidebarEvents = typeof SidebarEvents.Type;

const SidebarMessage = UiSchema.TaggedEnum({
  ChangedViewport: { mobile: Schema.Boolean },
  ChangedRail: {},
  Pressed: { reason: SidebarToggleReason },
});

type SidebarMessage = typeof SidebarMessage.Type;

/** Whether a row's tooltip is open. */
const hasTooltip = (props: SidebarProps): boolean => props.tooltip !== undefined && props.tooltip !== null;

/**
 * Follows the rail's `open` across renders, and hears the shortcut. Each time `open` changes, it
 * reports `ChangedRail`, and a page Sidebar writes it to the `sidebar:state` cookie, so a server
 * layout can read it for the first paint. A contained Sidebar writes none. A page Sidebar hears
 * the shortcut on the window and a contained one on its wrapper, as React Fuse does, through
 * core's `isSidebarShortcut`: the kit's key payload counts a `<select>` as a text field and
 * carries no `defaultPrevented` on an element, so the mount reads the native keydown instead. A
 * Sidebar in excluded content, such as a SkeletonReveal's ghost, hears no shortcut and writes no
 * cookie, so only the copy on screen answers the page.
 */
const TrackRail = Mount.makeStream(
  "Fuse.Sidebar.TrackRail",
  { args: { open: Schema.Boolean, page: Schema.Boolean, excluded: Schema.Boolean } },
  // The wrapper is the consumer's element of any tag, so the mount takes any node and writes
  // through an HTML element's document only.
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (wrapper: unknown, args, changes) =>
    Stream.callback<SidebarMessage>((queue) => {
      if (!isHTMLElement(wrapper)) return Effect.void;
      const view = wrapper.ownerDocument.defaultView;
      let current = args;
      let written = args.open;
      // Cancels the browser's own ⌘B, as React Fuse does, so a contained Sidebar's press reaches
      // a page Sidebar's window listener as handled.
      const hear = (page: boolean) => (event: KeyboardEvent) => {
        if (current.excluded || current.page !== page || !isSidebarShortcut(event)) return;
        event.preventDefault();
        // The repeats of a held shortcut are canceled as the press is, but only the press toggles.
        if (!event.repeat) Queue.offerUnsafe(queue, SidebarMessage.Pressed({ reason: "shortcut" }));
      };
      const onWindow = hear(true);
      const onWrapper = hear(false);
      // The window may show another document by cleanup time, so the listeners leave by their signal.
      const listening = new AbortController();
      return Effect.acquireRelease(
        Effect.sync(() => {
          view?.addEventListener("keydown", onWindow, { signal: listening.signal });
          wrapper.addEventListener("keydown", onWrapper, { signal: listening.signal });
        }).pipe(
          Effect.andThen(
            Effect.forkScoped(
              Stream.runForEach(changes, (next) =>
                Effect.sync(() => {
                  current = next;
                  if (next.open === written) return;
                  written = next.open;
                  if (next.page && !next.excluded)
                    wrapper.ownerDocument.cookie = `${SIDEBAR_COOKIE_NAME}=${String(next.open)}; path=/; max-age=${String(SIDEBAR_COOKIE_MAX_AGE)}`;
                  Queue.offerUnsafe(queue, SidebarMessage.ChangedRail());
                })
              )
            )
          )
        ),
        () =>
          Effect.sync(() => {
            listening.abort();
          })
      );
    })
);

/** Writes a menu badge's width on its menu item while the badge is in the page, through core's watch. */
const WatchBadgeRoom = elementMount("Fuse.Sidebar.WatchBadgeRoom", watchMenuBadgeRoom);

/**
 * The Sidebar's state as a headless component: whether the viewport is below 768px, and the
 * toggle requests. `wrapper`, `trigger` and `rail` add its handlers to the consumer's elements, and
 * `menuBadge` writes the badge's width on its menu item, so the menu button reserves it.
 * A press on the trigger or the rail, or the shortcut, emits `ToggledMobile` below 768px and
 * `Toggled` above it. A page Sidebar hears the shortcut on the window, and a contained one on its
 * wrapper, from its own descendants only. The server renders the desktop rail, and the first
 * browser frame reads the viewport.
 */
export const SidebarState = Html.component({
  name: "FuseSidebar",
  props: SidebarProps,
  model: Schema.Struct({ mobile: Schema.Boolean }),
  message: SidebarMessage,
  events: SidebarEvents,
  reads: { scope: { provider: OverlayExclusion, optional: true } },
  restore: false,
}).make({
  init: () => ({ mobile: false }),
  update: {
    // A tooltip shows on the collapsed desktop rail only. When the rail expands or turns into the
    // phone Sheet, the open tooltip asks to close, as React Fuse's disabled tooltip closes. It also
    // asks when the Sheet turns back into the rail, since the consumer can store a row's key while
    // the Sheet stands in for the rail. The first report on a desktop viewport changes nothing, so a
    // tooltip the consumer opened stays.
    ChangedViewport: ($, { mobile }) => {
      const next = $.evolve({ mobile });
      return mobile !== $.model.mobile && hasTooltip($.props)
        ? next.emit(SidebarEvents.ToggledTooltip({ key: null }))
        : next;
    },
    ChangedRail: ($) =>
      $.props.open && hasTooltip($.props) ? $.emit(SidebarEvents.ToggledTooltip({ key: null })) : $.model,
    Pressed: ($, { reason }) =>
      $.model.mobile
        ? $.emit(SidebarEvents.ToggledMobile({ open: !$.props.openMobile, reason }))
        : $.emit(SidebarEvents.Toggled({ open: !$.props.open, reason })),
  },
  subscriptions: () => [
    HtmlSubscription.onMediaQuery(MOBILE_MEDIA_QUERY, (mobile) => SidebarMessage.ChangedViewport({ mobile })),
  ],
  parts: (p, model) => {
    const page = (p.props.bounds ?? "page") === "page";
    return {
      mobile: model.mobile,
      wrapper: p.part("div", (b) =>
        b.onMount(TrackRail({ open: p.props.open, page, excluded: p.reads.scope?.excluded === true }))
      ),
      trigger: p.part("button", (b) => b.on("click", SidebarMessage.Pressed({ reason: "trigger-press" }))),
      rail: p.part("button", (b) => b.on("click", SidebarMessage.Pressed({ reason: "rail-press" }))),
      menuBadge: p.part("div", (b) => b.onMount(WatchBadgeRoom())),
    };
  },
});
import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";
