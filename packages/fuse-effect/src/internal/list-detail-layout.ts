// ListDetail's layout in the kit's style: a headless component that reads which layout the root's
// container query gives, and the mounts that carry focus across a change of layout. React Fuse's
// `ListDetailRoot` keeps the same state in refs and layout effects.
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import * as HtmlSubscription from "effect/ui/html/HtmlSubscription";
import { DrawerDismissReason } from "effect/ui/kit";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";

import { activeElementFrom } from "@elmeragroup/fuse-core/dom/active-element";
import { containsAcrossShadowRoots, isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

import { tabStopsIn } from "./tab-stops";

/** Where the detail shows: `split` in a pane beside the list, `overlay` in a Sheet over it. */
export const ListDetailLayoutName = Schema.Literals(["split", "overlay"]);

/** Where the detail shows. */
export type ListDetailLayoutName = typeof ListDetailLayoutName.Type;

/**
 * The root width from which the detail sits beside the list: Tailwind's `@3xl`, `@4xl` or `@5xl`
 * container size, or `never` for a list that keeps every width and opens its detail in a Sheet.
 */
export const ListDetailSplit = Schema.Literals(["3xl", "4xl", "5xl", "never"]);

/** The root width from which the detail sits beside the list. */
export type ListDetailSplit = typeof ListDetailSplit.Type;

/**
 * Why the detail asks to close: the Sheet's reasons, `swipe` among them, or `pane`, when the root
 * shows the open item in its pane beside the list, where the Sheet has nothing to show.
 */
export const ListDetailCloseReason = Schema.Literals([...DrawerDismissReason.literals, "pane"]);

/** Why the detail asks to close. */
export type ListDetailCloseReason = typeof ListDetailCloseReason.Type;

/**
 * What a ListDetail emits. `RequestedOpen` asks for the Sheet to open, when the root stops splitting
 * with focus in the pane. `RequestedClose` asks for it to close, with the reason. The consumer
 * decides whether to change `open`.
 */
export const ListDetailEvents = UiSchema.TaggedEnum({
  RequestedOpen: {},
  RequestedClose: { reason: ListDetailCloseReason },
});

/** What a ListDetail emits. */
export type ListDetailEvents = typeof ListDetailEvents.Type;

const LayoutMessage = UiSchema.TaggedEnum({
  Measured: { layout: ListDetailLayoutName, focused: Schema.Boolean, rising: Schema.Boolean },
  DrewDetail: {},
});

type LayoutMessage = typeof LayoutMessage.Type;

/** The selector of the pane and of the Sheet's popup, which both carry the detail's slot. */
const DETAIL = '[data-slot="list-detail-detail"]';
const LIST = '[data-slot="list-detail-list"]';
const ROOT = '[data-slot="list-detail"]';

/** The elements of `root`'s own slot, leaving those of a ListDetail nested in it. */
const own = (root: HTMLElement, selector: string): ReadonlyArray<HTMLElement> =>
  [...root.querySelectorAll<HTMLElement>(selector)].filter((element) => element.closest(ROOT) === root);

/** Whether focus is in the root's detail, the pane or the Sheet, or in a popup drawn inside it. */
const focusInDetail = (root: HTMLElement): boolean => {
  const active = activeElementFrom(root);
  return active !== null && own(root, DETAIL).some((detail) => containsAcrossShadowRoots(detail, active));
};

/** Whether nothing holds focus, as after the focused element left the page. */
const focusLost = (root: HTMLElement): boolean => {
  const active = activeElementFrom(root);
  return active === null || active === root.ownerDocument.body;
};

/** Runs `f` on the root's next animation frame. */
const nextFrame = (root: HTMLElement, f: () => void): void => {
  const view = root.ownerDocument.defaultView;
  if (view === null) setTimeout(f, 0);
  else view.requestAnimationFrame(f);
};

/**
 * Follows the root's container query through the probe, its last child, which has a box only while
 * the query matches, and reports the layout with whether focus is in the detail. It reports again
 * when `open` or `split` changes, so the root answers an `open` the pane shows and a `split` that
 * drops the pane. It records the list's last focused element, and returns focus there when a Sheet
 * the root opened on narrowing closes with focus in it.
 */
const TrackLayout = Mount.makeStream(
  "Fuse.ListDetail.TrackLayout",
  { args: { open: Schema.Boolean, split: ListDetailSplit, opened: Schema.Boolean } },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (root: unknown, args, changes) =>
    Stream.callback<LayoutMessage>((queue) => {
      if (!(root instanceof HTMLElement)) return Effect.void;
      let current = args;
      let wasOpen = args.open;
      let listFocus: HTMLElement | null = null;
      const probe = root.lastElementChild;
      const measure = (): void => {
        if (!(probe instanceof HTMLElement)) return;
        const layout = getComputedStyle(probe).display === "none" ? "overlay" : "split";
        const rising = current.open && !wasOpen;
        wasOpen = current.open;
        Queue.offerUnsafe(queue, LayoutMessage.Measured({ layout, focused: focusInDetail(root), rising }));
      };
      // The list item that last held focus, or else the list's first Tab stop, or else the list.
      const returnToList = (): void => {
        const list = own(root, LIST)[0];
        const target =
          listFocus?.isConnected === true
            ? listFocus
            : list === undefined
              ? undefined
              : (tabStopsIn(list)[0] ?? list);
        target?.focus();
      };
      const onFocusIn = (event: FocusEvent): void => {
        const target = event.composedPath()[0] ?? null;
        if (!isHTMLElement(target)) return;
        const list = own(root, LIST)[0];
        if (list !== undefined && containsAcrossShadowRoots(list, target)) listFocus = target;
      };
      const onChange = (next: typeof args): void => {
        const previous = current;
        current = next;
        // The kit leaves focus where it was, as the Sheet's `finalFocus` is off; once it has made
        // the closing panel inert, focus still in it, or lost with it, goes back to the list.
        if (previous.open && !next.open && previous.opened)
          nextFrame(root, () => {
            if (focusInDetail(root) || focusLost(root)) returnToList();
          });
        measure();
      };
      const observer = new ResizeObserver(measure);
      return Effect.acquireRelease(
        Effect.sync(() => {
          root.addEventListener("focusin", onFocusIn, { capture: true });
          if (probe instanceof HTMLElement) observer.observe(probe);
          measure();
        }).pipe(
          Effect.andThen(
            Effect.forkScoped(Stream.runForEach(changes, (next) => Effect.sync(() => onChange(next))))
          )
        ),
        () =>
          Effect.sync(() => {
            observer.disconnect();
            root.removeEventListener("focusin", onFocusIn, { capture: true });
          })
      );
    })
);

/**
 * Focuses the pane once it mounts, when the root widened with focus in the Sheet. The Sheet and any
 * dialog open in it return focus on the frame after they leave, so the pane takes focus on the
 * frame after that.
 */
const FocusPane = Mount.make(
  "Fuse.ListDetail.FocusPane",
  { args: { focus: Schema.Boolean } },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (pane: unknown, args) =>
    Effect.sync(() => {
      if (args.focus && pane instanceof HTMLElement)
        nextFrame(pane, () => nextFrame(pane, () => pane.focus()));
      return Component.noop;
    })
);

/**
 * The layout as a headless part, as the kit draws its own behavior. `root` adds the tracking mount,
 * `pane` the focus a widening carries into the pane. The parts also return the layout, whether the
 * client has read it, whether the open Sheet is one the root opened on narrowing, whether the
 * detail was just drawn anew in another layout, and an id for the title.
 */
export const ListDetailLayout = Html.component({
  name: "FuseListDetailLayout",
  props: Schema.Struct({ open: Schema.Boolean, split: ListDetailSplit }),
  model: Schema.Struct({
    read: Schema.NullOr(ListDetailLayoutName),
    opened: Schema.Boolean,
    requested: Schema.Boolean,
    focusPane: Schema.Boolean,
    dismissing: Schema.Boolean,
  }),
  message: LayoutMessage,
  events: ListDetailEvents,
  restore: false,
}).make({
  init: () => ({ read: null, opened: false, requested: false, focusPane: false, dismissing: false }),
  update: {
    Measured: ($, { layout, focused, rising }) => {
      const open = $.props.open;
      const previous = $.model.read;
      const crossed = previous !== null && previous !== layout && focused;
      let opened = $.model.opened;
      let requested = $.model.requested;
      const events: Array<ListDetailEvents> = [];
      if (crossed && layout === "overlay") {
        if (open) opened = true;
        else {
          requested = true;
          events.push(ListDetailEvents.RequestedOpen());
        }
      }
      if (open && rising) {
        opened = requested;
        requested = false;
      }
      if (layout === "split" && open) events.push(ListDetailEvents.RequestedClose({ reason: "pane" }));
      // A widening with focus in the Sheet focuses the pane as it mounts. Several readings can land
      // before it does, so the request holds until the layout leaves the split.
      const focusPane = layout === "split" && (crossed || $.model.focusPane);
      // The detail is drawn anew in the other layout, so a dialog open in the old one closes with
      // it, as React Fuse's unmounts with the Sheet or the pane.
      const dismissing = (previous !== null && previous !== layout) || $.model.dismissing;
      return $.set({ read: layout, opened, requested, focusPane, dismissing }).emit(...events);
    },
    DrewDetail: ($) => $.evolve({ dismissing: () => false }),
  },
  // The frame after the detail drew in the new layout, the pane or an open Sheet, its dialogs have
  // asked to close, and a dialog opened from then on keeps its state. A Sheet that opens later
  // closes the dialogs in it as it opens.
  subscriptions: ({ model, props }) => [
    model.dismissing &&
      (model.read === "split" || props.open) &&
      HtmlSubscription.onAnimationFrame(() => LayoutMessage.DrewDetail()),
  ],
  parts: (p, model) => {
    const { open, split } = p.props;
    // Split on the server and until the client reads the query, as the pane's own CSS is.
    const layout: ListDetailLayoutName = model.read ?? (split === "never" ? "overlay" : "split");
    return {
      layout,
      settled: model.read !== null,
      opened: model.opened,
      dismissing: model.dismissing,
      titleId: p.id("title"),
      root: p.part((b) => b.onMount(TrackLayout({ open, split, opened: model.opened }))),
      pane: p.part((b) => b.onMount(FocusPane({ focus: model.focusPane }))),
    };
  },
});
