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
import { containsAcrossShadowRoots, isHTMLElement, windowShowing } from "@elmeragroup/fuse-core/dom/dom-node";

import { tabStopsIn, treeOf } from "./tab-stops";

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
  Departed: {},
});

type LayoutMessage = typeof LayoutMessage.Type;

/**
 * The attributes that mark one ListDetail's list and detail, the pane or the Sheet's popup, with the
 * instance's id. They are private to Fuse, so a consumer that renames a part's `data-slot` keeps
 * them, and a ListDetail nested in another marks its parts with its own id.
 */
export const LIST_MARK = "data-fuse-list-detail-list";
export const DETAIL_MARK = "data-fuse-list-detail-detail";

/** The elements under `root` that carry `mark` with the instance's `id`. */
const marked = (root: HTMLElement, mark: string, id: string): ReadonlyArray<HTMLElement> => [
  ...root.querySelectorAll<HTMLElement>(`[${mark}="${CSS.escape(id)}"]`),
];

/** Whether focus is in the root's detail, the pane or the Sheet, or in a popup drawn inside it. */
const focusInDetail = (root: HTMLElement, id: string): boolean => {
  const active = activeElementFrom(root);
  return (
    active !== null &&
    marked(root, DETAIL_MARK, id).some((detail) => containsAcrossShadowRoots(detail, active))
  );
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
 * The roots' breakpoint probes. Each probe's mount records it before the host commits, so the root's
 * mount finds its own among its children, whatever else the consumer appends there.
 */
const probes = new WeakSet<Element>();

const MarkProbe = Mount.make(
  "Fuse.ListDetail.MarkProbe",
  { beforeCommit: true },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (node: unknown) => {
    if (isHTMLElement(node)) probes.add(node);
    return Effect.succeed(Component.noop);
  }
);

/** Whether `active` is in a detail of the instance other than the pane: the departing Sheet. */
const inDepartingDetail = (pane: HTMLElement, id: string, active: Element): boolean =>
  [...treeOf(pane).querySelectorAll(`[${DETAIL_MARK}="${CSS.escape(id)}"]`)].some(
    (detail) => !containsAcrossShadowRoots(pane, detail) && containsAcrossShadowRoots(detail, active)
  );

/**
 * Follows the root's container query through its probe child, which has a box only while the query
 * matches, and reports the layout with whether focus is in the detail. It reports again
 * when `open` or `split` changes, so the root answers an `open` the pane shows and a `split` that
 * drops the pane. It records the list's last focused element, and returns focus there when a Sheet
 * the root opened on narrowing closes with focus in it.
 */
const TrackLayout = Mount.makeStream(
  "Fuse.ListDetail.TrackLayout",
  { args: { id: Schema.String, open: Schema.Boolean, split: ListDetailSplit, opened: Schema.Boolean } },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (root: unknown, args, changes) =>
    Stream.callback<LayoutMessage>((queue) => {
      if (!isHTMLElement(root)) return Effect.void;
      let current = args;
      let wasOpen = args.open;
      let listFocus: HTMLElement | null = null;
      const probe = [...root.children].find((child) => probes.has(child)) ?? null;
      /** The layout the root's width gives now, or `null` without a probe. */
      const layoutNow = (): ListDetailLayoutName | null =>
        isHTMLElement(probe) ? (getComputedStyle(probe).display === "none" ? "overlay" : "split") : null;
      // Whether a reading was skipped while the root had no box.
      let skipped = false;
      const measure = (): void => {
        const layout = layoutNow();
        // A root hidden by an ancestor, such as a closed tab, has no width to read a layout from. It
        // keeps the layout it had, with the draft and the focus in it, until it shows again.
        skipped = root.getClientRects().length === 0;
        if (layout === null || skipped) return;
        const rising = current.open && !wasOpen;
        wasOpen = current.open;
        Queue.offerUnsafe(
          queue,
          LayoutMessage.Measured({ layout, focused: focusInDetail(root, args.id), rising })
        );
      };
      // The list item that last held focus, or else the list's first Tab stop, or else the list.
      const returnToList = (): void => {
        const list = marked(root, LIST_MARK, args.id)[0];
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
        const list = marked(root, LIST_MARK, args.id)[0];
        if (list !== undefined && containsAcrossShadowRoots(list, target)) listFocus = target;
      };
      const onChange = (next: typeof args): void => {
        const previous = current;
        current = next;
        // The kit leaves focus where it was, as the Sheet's `finalFocus` is off; once it has made
        // the closing panel inert, focus still in it, or lost with it, goes back to the list. A
        // Sheet that closes because the root widened leaves focus to the pane.
        if (previous.open && !next.open && previous.opened && layoutNow() !== "split")
          nextFrame(root, () => {
            if (focusInDetail(root, args.id) || focusLost(root)) returnToList();
          });
        measure();
      };
      // The probe has no box in a hidden root or in a narrow one, so it does not report a root that
      // shows again too narrow for the pane. The root's own box does. The root also reports every
      // resize, and each reading can ask for the Sheet to close again, so its entries count only
      // after a skipped reading.
      const observer = new ResizeObserver((entries) => {
        if (skipped || entries.some(({ target }) => target === probe)) measure();
      });
      return Effect.acquireRelease(
        Effect.sync(() => {
          root.addEventListener("focusin", onFocusIn, { capture: true });
          if (isHTMLElement(probe)) observer.observe(probe);
          observer.observe(root);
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
 * Focuses the pane once it mounts, when the root widened with focus in the Sheet. Any dialog open
 * in the Sheet returns focus on the frame after it leaves, so the pane takes focus on the frame
 * after that, and only while focus is lost, still in the departing Sheet, or on the element in the
 * pane that held it as the pane mounted, such as a menu the detail draws again, as the kit's Dialog
 * checks focus before a delayed restore. Focus the app moved anywhere else meanwhile, the pane's
 * own controls included, stays there. A pane that leaves first cancels the frame it waits for.
 */
const FocusPane = Mount.makeStream(
  "Fuse.ListDetail.FocusPane",
  { args: { id: Schema.String, focus: Schema.Boolean } },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (pane: unknown, args) =>
    Stream.callback<never>(() => {
      const view = isHTMLElement(pane) ? pane.ownerDocument.defaultView : null;
      if (!args.focus || !isHTMLElement(pane) || view === null) return Effect.void;
      /** The frame the pane waits for, with the document whose window scheduled it. */
      let frame: { readonly id: number; readonly document: Document } | null = null;
      let mountFocus: Element | null = null;
      const take = (): void => {
        frame = null;
        const active = activeElementFrom(pane);
        if (
          focusLost(pane) ||
          (active !== null &&
            (containsAcrossShadowRoots(pane, active)
              ? active === mountFocus
              : inDepartingDetail(pane, args.id, active)))
        )
          pane.focus();
      };
      return Effect.acquireRelease(
        Effect.sync(() => {
          mountFocus = activeElementFrom(pane);
          frame = {
            id: view.requestAnimationFrame(() => {
              frame = { id: view.requestAnimationFrame(take), document: view.document };
            }),
            document: view.document,
          };
        }),
        () =>
          Effect.sync(() => {
            // Through the window that scheduled the frame, which may show another document by now.
            if (frame !== null) windowShowing(frame.document)?.cancelAnimationFrame(frame.id);
          })
      );
    })
);

/**
 * The layout as a headless part, as the kit draws its own behavior. `root` adds the tracking mount,
 * `pane` the focus a widening carries into the pane, and `probe` marks the root's breakpoint probe.
 * The parts also return the layout, whether the client has read it, whether the open Sheet is one
 * the root opened on narrowing, whether the detail drawn is departing, the instance's id for the
 * private marks, and an id for the title.
 *
 * A change of layout takes two steps. The reading that finds it keeps the old detail drawn and
 * marks it departing, so the dialogs open in it ask to close while they are still mounted. On the
 * next frame `Departed` draws the detail in the new layout, and nothing of the departing mark stays
 * to reach a dialog opened later.
 */
export const ListDetailLayout = Html.component({
  name: "FuseListDetailLayout",
  props: Schema.Struct({ open: Schema.Boolean, split: ListDetailSplit }),
  model: Schema.Struct({
    read: Schema.NullOr(ListDetailLayoutName),
    /** The layout the root is moving to, while the old detail is still drawn, or `null`. */
    departing: Schema.NullOr(ListDetailLayoutName),
    opened: Schema.Boolean,
    requested: Schema.Boolean,
    focusPane: Schema.Boolean,
  }),
  message: LayoutMessage,
  events: ListDetailEvents,
  restore: false,
}).make({
  init: () => ({ read: null, departing: null, opened: false, requested: false, focusPane: false }),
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
      // A request the consumer ignored belongs to the overlay that asked it, so it expires when the
      // split returns and cannot claim a later open.
      if (layout === "split") requested = false;
      if (layout === "split" && open) events.push(ListDetailEvents.RequestedClose({ reason: "pane" }));
      // A widening with focus in the Sheet focuses the pane as it mounts. Several readings can land
      // before it does, so the request holds until the layout leaves the split.
      const focusPane = layout === "split" && (crossed || $.model.focusPane);
      // The first reading draws its layout at once; a change keeps the old detail for one frame.
      const read = previous ?? layout;
      const departing = read === layout ? null : layout;
      return $.set({ read, departing, opened, requested, focusPane }).emit(...events);
    },
    Departed: ($) => $.evolve({ read: (read) => $.model.departing ?? read, departing: () => null }),
  },
  // The frame after the departing detail was drawn, its dialogs have asked to close, so the new
  // layout's detail replaces it.
  subscriptions: ({ model }) => [
    model.departing !== null && HtmlSubscription.onAnimationFrame(() => LayoutMessage.Departed()),
  ],
  parts: (p, model) => {
    const { open, split } = p.props;
    const id = p.id("list-detail");
    // Split on the server and until the client reads the query, as the pane's own CSS is.
    const layout: ListDetailLayoutName = model.read ?? (split === "never" ? "overlay" : "split");
    return {
      layout,
      settled: model.read !== null,
      opened: model.opened,
      departing: model.departing !== null,
      id,
      titleId: p.id("title"),
      root: p.part((b) => b.onMount(TrackLayout({ id, open, split, opened: model.opened }))),
      pane: p.part((b) => b.onMount(FocusPane({ id, focus: model.focusPane }))),
      probe: p.part("span", (b) => b.onMount(MarkProbe())),
    };
  },
});
