import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";

const PresenceMessage = UiSchema.TaggedEnum({
  Showed: {},
  Started: {},
  Counted: { shown: Schema.Finite },
  Finished: {},
});

type PresenceMessage = typeof PresenceMessage.Type;

/**
 * The marker the bar part writes, its value the presence's own id, as the kit's ScrollArea marks
 * its parts. The region finds its own bar, the element whose transitions the exit waits for, under
 * any `data-slot` the consumer gives it and past another ActionBar drawn in the region.
 */
const BAR_MARKER = "data-fuse-action-bar";

/** Whether an animation ends, so the exit can wait for it. An infinite one never settles. */
const finite = (animation: Animation): boolean =>
  Number.isFinite(Number(animation.effect?.getComputedTiming().endTime));

/**
 * Follows the bar's `open` across renders. It reports when the bar shows, when its first open frame
 * has painted, and when its exit transitions have finished. Focus entering the bar from outside
 * records where it came from, and a close with focus inside the bar returns it there, or blurs it
 * when that element is gone. It asks to run before the host commits, so focus moves before the
 * closing bar turns `inert`. A menu item's pick still commits first, and the `inert` bar then drops
 * the focus, which the close returns too.
 */
const TrackPresence = Mount.makeStream(
  "Fuse.ActionBar.TrackPresence",
  { args: { open: Schema.Boolean, count: Schema.Finite, bar: Schema.String }, beforeCommit: true },
  // The region is the wrapper's own element, so the mount takes any node and follows only an HTML
  // element, which the region always is in a browser host.
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (region: unknown, args, changes) =>
    Stream.callback<PresenceMessage>((queue) => {
      if (!isHTMLElement(region)) return Effect.void;
      const view = region.ownerDocument.defaultView;
      const frame = (f: () => void): void => {
        if (view === null) setTimeout(f, 0);
        else view.requestAnimationFrame(f);
      };
      const send = (message: PresenceMessage): void => {
        Queue.offerUnsafe(queue, message);
      };
      let current = args;
      let generation = 0;
      let returnTo: HTMLElement | null = null;
      let droppedByInert = false;
      const bar = (): HTMLElement | null =>
        region.querySelector<HTMLElement>(`[${BAR_MARKER}="${CSS.escape(args.bar)}"]`);
      const onFocusIn = (event: FocusEvent): void => {
        const from = event.relatedTarget;
        const own = bar();
        if (own !== null && isHTMLElement(from) && !own.contains(from)) returnTo = from;
        droppedByInert = false;
      };
      const onFocusOut = (event: FocusEvent): void => {
        droppedByInert = event.relatedTarget === null && bar()?.closest("[inert]") != null;
      };
      const settle = (): void => {
        const mine = ++generation;
        const live = (): boolean => mine === generation && region.isConnected;
        const wait = (): void => {
          if (!live()) return;
          const running = (bar()?.getAnimations() ?? []).filter(finite);
          if (running.length === 0) {
            send(PresenceMessage.Finished());
            return;
          }
          // A cancelled animation means a newer one may be running, so look again on the next frame.
          void Promise.allSettled(running.map((animation) => animation.finished)).then((results) => {
            if (results.some((result) => result.status === "rejected")) frame(wait);
            else if (live()) send(PresenceMessage.Finished());
          });
        };
        // Two frames: the commit that writes `data-ending-style` starts the transitions.
        frame(() => frame(wait));
      };
      const onChange = (next: typeof args): void => {
        const previous = current;
        current = next;
        if (previous.open && !next.open) {
          // Read from the region's own root, as the document names only the host for focus inside
          // a shadow root.
          const focused = activeElementFrom(region);
          const own = bar();
          // The record belongs to this selection, so every close ends it.
          const target = returnTo;
          returnTo = null;
          const held = own !== null && isHTMLElement(focused) && own.contains(focused);
          const dropped = droppedByInert && (focused === null || focused === region.ownerDocument.body);
          if ((held || dropped) && target?.isConnected === true) target.focus();
          else if (held) focused.blur();
          settle();
        }
        // The open bar shows the count it is drawn with; the model keeps it for the leaving bar.
        if (next.open && next.count !== previous.count) send(PresenceMessage.Counted({ shown: next.count }));
        if (!previous.open && next.open) {
          generation++;
          send(PresenceMessage.Showed());
          frame(() => frame(() => send(PresenceMessage.Started())));
        }
      };
      return Effect.acquireRelease(
        Effect.sync(() => {
          region.addEventListener("focusin", onFocusIn);
          region.addEventListener("focusout", onFocusOut);
        }).pipe(
          Effect.andThen(
            Effect.forkScoped(Stream.runForEach(changes, (next) => Effect.sync(() => onChange(next))))
          )
        ),
        () =>
          Effect.sync(() => {
            generation++;
            region.removeEventListener("focusin", onFocusIn);
            region.removeEventListener("focusout", onFocusOut);
          })
      );
    })
);

/**
 * The bar's presence as a headless part, as the kit draws its own transitions: `region` adds the
 * mount to the element that holds the live region and the positioner, and `bar` marks the bar
 * with the presence's id. The parts also return whether the bar is drawn, `mounted`, the transition
 * status for `data-starting-style` and `data-ending-style`, and `shown`, the count the bar shows,
 * which keeps the last count above zero while the bar leaves.
 */
export const ActionBarPresence = Html.component({
  name: "FuseActionBarPresence",
  props: Schema.Struct({ count: Schema.Finite }),
  model: Schema.Struct({ mounted: Schema.Boolean, started: Schema.Boolean, shown: Schema.Finite }),
  message: PresenceMessage,
  // Presence follows the bar's transitions, which only the page on screen knows.
  restore: false,
}).make({
  init: ({ props }) => ({ mounted: props.count > 0, started: props.count > 0, shown: props.count }),
  update: {
    Showed: ($) => $.evolve({ mounted: true }),
    Started: ($) => ($.props.count > 0 ? $.evolve({ started: true }) : $.model),
    Counted: ($, { shown }) => $.evolve({ shown }),
    Finished: ($) => ($.props.count > 0 ? $.model : $.evolve({ mounted: false, started: false })),
  },
  parts: (p, model) => {
    const open = p.props.count > 0;
    const bar = p.id("bar");
    return {
      open,
      mounted: open || model.mounted,
      status: open ? (model.started ? null : "starting") : model.mounted ? "ending" : null,
      shown: open ? p.props.count : model.shown,
      region: p.part("div", (b) => b.onMount(TrackPresence({ open, count: p.props.count, bar }))),
      bar: p.part("div", (b) => b.attr(BAR_MARKER, bar)),
    };
  },
});
import { activeElementFrom } from "@elmeragroup/fuse-core/dom/active-element";
import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";
