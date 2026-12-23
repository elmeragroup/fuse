// The Carousel's DOM work, as two mounts that report into the component's messages. The viewport's
// mount runs core's engine, React Fuse's own, unchanged: it measures the scroll-snap viewport,
// reports the slides in view and the page a scroll lands on, and scrolls to the page the consumer
// holds. The root's mount runs rotation: it reads hover, keyboard focus, the document's visibility
// and the motion preference, and counts out each page's delay.
import { LocalizedStringFormatter } from "@internationalized/string";
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Mount from "effect/ui/Mount";

import { carouselStrings } from "@elmeragroup/fuse-core/components/carousel/intl/index";
import { activeElementFrom } from "@elmeragroup/fuse-core/dom/active-element";
import { createCarouselEngine } from "@elmeragroup/fuse-core/dom/carousel/carousel-engine";
import type { CarouselEngine, CarouselSnapshot } from "@elmeragroup/fuse-core/dom/carousel/carousel-engine";
import {
  hoveredNow,
  keyboardFocusInside,
  keyboardFocusedElement,
  stillKeyboardFocused,
} from "@elmeragroup/fuse-core/dom/carousel/carousel-rotation-focus";
import { containsAcrossShadowRoots, isHTMLElement, isNode } from "@elmeragroup/fuse-core/dom/dom-node";

import { SupportedLocaleSchema } from "../locale-provider";
import { CarouselMessage, CarouselOrientation } from "./carousel-model";

/**
 * The marker the slide part writes, its value the carousel's own id, as the kit's ScrollArea marks
 * its parts. The consumer may rename a slide's `data-slot`, and a carousel nested in a slide marks
 * its slides with its own id, so they stay that carousel's.
 */
export const SLIDE_MARKER = "data-carousel-slide";

/** The viewport's slides, the ones marked with `owner`, in document order. */
const slidesOf = (viewport: HTMLElement, owner: string): ReadonlyArray<HTMLElement> =>
  Array.from(viewport.querySelectorAll(`[${SLIDE_MARKER}="${CSS.escape(owner)}"]`)).filter(isHTMLElement);

const ViewportArgs = {
  /** The id the carousel's slides are marked with. */
  owner: Schema.String,
  index: Schema.Finite,
  settled: Schema.Finite,
  orientation: CarouselOrientation,
  /** The `seq` of the press or turn waiting for a measurement, or 0 with none. */
  pending: Schema.Finite,
  /** The locale of the slides' place names. */
  locale: SupportedLocaleSchema,
};

/** What the viewport's mount last wrote on a slide, so it never takes over the consumer's own. */
type Written = { inert: boolean; label: string | null };

/**
 * Runs core's engine on the viewport. The engine reads its slides from a set this mount keeps
 * equal to the slides in the viewport: a mutation observer created before the engine's refills it,
 * and runs first, so the engine's own reconciliation after a change already counts the new slides.
 * A new `index` or `settled` is the commit React Fuse's Root makes, and a new orientation makes a
 * new engine, as React Fuse's does. A new `pending`, or one already waiting as the mount starts,
 * measures first, as React Fuse's Root does before it resolves a press, and sends `Resolved` with the
 * fresh page count.
 *
 * It writes each slide's state onto the slide's element, as React Fuse's Slide reads it for its own
 * element: `inert` while the slide is measured, out of view and holds no focus, and the place name,
 * such as "3 of 6", while the slide is measured and has no `aria-label` or `aria-labelledby` of the
 * consumer's. The renderer moves a keyed slide's element with its key, so the state stays with the
 * slide however the consumer chains the key, and the renderer leaves alone attributes the view never
 * names.
 */
export const TrackViewport = Mount.makeStream(
  "Fuse.Carousel.TrackViewport",
  { args: ViewportArgs },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (node: unknown, args, changes) =>
    Stream.callback<CarouselMessage>((queue) => {
      if (!isHTMLElement(node)) return Effect.void;
      const viewport = node;
      const send = (message: CarouselMessage) => Queue.offerUnsafe(queue, message);
      const members = new Set<HTMLElement>();
      let current = args;
      /** Refills `members` from the viewport, and says whether the slides or their order changed. */
      const refill = (): boolean => {
        const slides = slidesOf(viewport, current.owner);
        const changed =
          slides.length !== members.size || [...members].some((slide, place) => slides[place] !== slide);
        members.clear();
        for (const slide of slides) members.add(slide);
        return changed;
      };
      let latest: CarouselSnapshot | null = null;
      let strings = new LocalizedStringFormatter(current.locale, carouselStrings);
      const written = new WeakMap<HTMLElement, Written>();
      /** Writes one slide's state, leaving an attribute the mount did not write to its owner. */
      const write = (slide: HTMLElement, number: number | null, inert: boolean, count: number) => {
        const before = written.get(slide) ?? { inert: false, label: null };
        const ownInert = before.inert || !slide.hasAttribute("inert");
        if (ownInert) slide.toggleAttribute("inert", inert);
        const label = slide.getAttribute("aria-label");
        // A label the mount did not write is the consumer's, and so is any `aria-labelledby`.
        const consumers = label !== null && label !== before.label;
        const next =
          consumers || slide.hasAttribute("aria-labelledby") || number === null
            ? null
            : strings.format("slideLabel", { position: number + 1, count });
        if (!consumers && next !== label) {
          if (next === null) slide.removeAttribute("aria-label");
          else slide.setAttribute("aria-label", next);
        }
        written.set(slide, { inert: ownInert && inert, label: next });
      };
      /**
       * Writes each slide's state from the latest measurement, with the slide that holds `active`
       * reachable out of view. Visibility and focus come from the same list of slides, so neither
       * can name a slide the other has moved past.
       */
      const apply = (active: EventTarget | null = activeElementFrom(viewport)) => {
        if (latest === null) return;
        const snapshot = latest;
        for (const slide of slidesOf(viewport, current.owner)) {
          const number = snapshot.numbers.get(slide) ?? null;
          // Focus inside a shadow root in the slide counts as the slide's.
          const holding = isNode(active) && containsAcrossShadowRoots(slide, active);
          write(
            slide,
            number,
            number !== null && !snapshot.visible.has(slide) && !holding,
            snapshot.slides.length
          );
        }
      };
      /** Writes each slide's state and reports the latest measurement. */
      const report = () => {
        if (latest === null) return;
        const snapshot = latest;
        apply();
        send(
          CarouselMessage.Measured({
            pageCount: snapshot.pages.positions.length,
            slideCount: snapshot.slides.length,
            leading: [...snapshot.pages.leadingSlides],
          })
        );
      };
      const onFocusIn = (event: FocusEvent) => apply(event.target);
      const onFocusOut = (event: FocusEvent) => apply(event.relatedTarget);
      const view = viewport.ownerDocument.defaultView;
      // A slide that joins, leaves or moves reports again, as the engine counts the new slides. A
      // consumer's name that goes away leaves the slide to its place name.
      const observer =
        view === null
          ? null
          : new view.MutationObserver((records) => {
              if (refill()) report();
              else if (records.some((record) => record.type === "attributes")) apply();
            });
      let engine: CarouselEngine | null = null;
      const start = () => {
        engine = createCarouselEngine(viewport, current.orientation, members, {
          onSnapshot: (snapshot) => {
            latest = snapshot;
            report();
          },
          onPage: (page, pageCount) => send(CarouselMessage.Scrolled({ page, pageCount })),
          onInteract: () => send(CarouselMessage.Interacted()),
          onSettle: () => send(CarouselMessage.Settled()),
        });
        refill();
        engine.commit({ index: current.index, settled: current.settled });
      };
      /** Answers the waiting presses with a fresh page count. */
      const resolve = (seq: number) =>
        send(CarouselMessage.Resolved({ seq, pageCount: engine?.refresh() ?? 0 }));
      const follow = (next: typeof args) => {
        const reoriented = next.orientation !== current.orientation;
        const relabeled = next.locale !== current.locale;
        const previous = current.pending;
        current = next;
        if (relabeled) {
          strings = new LocalizedStringFormatter(next.locale, carouselStrings);
          apply();
        }
        if (reoriented) {
          engine?.destroy();
          start();
        } else {
          refill();
          engine?.commit({ index: next.index, settled: next.settled });
        }
        if (next.pending !== 0 && next.pending !== previous) resolve(next.pending);
      };
      return Effect.acquireRelease(
        Effect.sync(() => {
          observer?.observe(viewport, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ["aria-label", "aria-labelledby"],
          });
          viewport.addEventListener("focusin", onFocusIn);
          viewport.addEventListener("focusout", onFocusOut);
          start();
          // Presses made before the view drew the viewport have waited for this mount.
          if (current.pending !== 0) resolve(current.pending);
        }).pipe(
          Effect.tap(() =>
            Effect.forkScoped(Stream.runForEach(changes, (next) => Effect.sync(() => follow(next))))
          )
        ),
        () =>
          Effect.sync(() => {
            engine?.destroy();
            observer?.disconnect();
            viewport.removeEventListener("focusin", onFocusIn);
            viewport.removeEventListener("focusout", onFocusOut);
          })
      );
    })
);

const RotationArgs = {
  enabled: Schema.Boolean,
  running: Schema.Boolean,
  delay: Schema.Finite,
  index: Schema.Finite,
  pageCount: Schema.Finite,
};

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/**
 * Runs rotation on the root, as React Fuse's `useCarouselRotation` does. While `autoplay` is on it
 * reports a mouse or pen over the root, keyboard focus moving into it, the document's visibility
 * and the motion preference. Turning `autoplay` on reads the root as it is: hover already over it
 * pauses rotation, and keyboard focus already inside stops it. While `running`, every delay ends in
 * `Rotated`, so a consumer that keeps its page is asked again after each one. The delay counts afresh
 * whenever the page, the page count or the delay changes.
 */
export const TrackRotation = Mount.makeStream(
  "Fuse.Carousel.TrackRotation",
  { args: RotationArgs },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (node: unknown, args, changes) =>
    Stream.callback<CarouselMessage>((queue) => {
      if (!isHTMLElement(node)) return Effect.void;
      const root = node;
      const doc = root.ownerDocument;
      const view = doc.defaultView;
      const send = (message: CarouselMessage) => Queue.offerUnsafe(queue, message);
      const motion = view?.matchMedia(REDUCED_MOTION) ?? null;
      // Tracked with or without rotation, so turning `autoplay` on reads hover and focus that began
      // before it.
      let pointerOver = false;
      let keyboardFocused: Element | null = null;
      let current = args;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const read = () =>
        send(
          CarouselMessage.ReadRotation({
            hovered: pointerOver || hoveredNow(root),
            focused: stillKeyboardFocused(keyboardFocused) || keyboardFocusInside(root),
            hidden: doc.visibilityState === "hidden",
            reduced: motion?.matches ?? false,
          })
        );
      const arm = () => {
        clearTimeout(timer);
        timer =
          current.enabled && current.running
            ? setTimeout(() => {
                arm();
                send(CarouselMessage.Rotated());
              }, current.delay)
            : undefined;
      };
      // A touch enters and leaves with the finger, so it never hovers; its drag stops rotation.
      const onPointerEnter = (event: PointerEvent) => {
        if (event.pointerType === "touch") return;
        pointerOver = true;
        if (current.enabled) send(CarouselMessage.Hovered({ hovered: true }));
      };
      const onPointerLeave = () => {
        pointerOver = false;
        if (current.enabled) send(CarouselMessage.Hovered({ hovered: false }));
      };
      const onFocusIn = (event: FocusEvent) => {
        const focused = isNode(event.target)
          ? keyboardFocusedElement(event.target.ownerDocument ?? doc)
          : null;
        keyboardFocused = focused;
        if (current.enabled && focused !== null) send(CarouselMessage.FocusedByKeyboard());
      };
      const onFocusOut = () => {
        keyboardFocused = null;
      };
      const onVisibility = () =>
        send(CarouselMessage.ChangedVisibility({ hidden: doc.visibilityState === "hidden" }));
      const onMotion = (event: MediaQueryListEvent) =>
        send(CarouselMessage.ChangedMotion({ reduced: event.matches }));
      const follow = (next: typeof args) => {
        const previous = current;
        current = next;
        if (!previous.enabled && next.enabled) read();
        else if (previous.enabled && !next.enabled) send(CarouselMessage.LeftRotation());
        arm();
      };
      return Effect.acquireRelease(
        Effect.sync(() => {
          root.addEventListener("pointerenter", onPointerEnter);
          root.addEventListener("pointerleave", onPointerLeave);
          root.addEventListener("focusin", onFocusIn);
          root.addEventListener("focusout", onFocusOut);
          doc.addEventListener("visibilitychange", onVisibility);
          motion?.addEventListener("change", onMotion);
          if (current.enabled) read();
          arm();
        }).pipe(
          Effect.tap(() =>
            Effect.forkScoped(Stream.runForEach(changes, (next) => Effect.sync(() => follow(next))))
          )
        ),
        () =>
          Effect.sync(() => {
            clearTimeout(timer);
            root.removeEventListener("pointerenter", onPointerEnter);
            root.removeEventListener("pointerleave", onPointerLeave);
            root.removeEventListener("focusin", onFocusIn);
            root.removeEventListener("focusout", onFocusOut);
            doc.removeEventListener("visibilitychange", onVisibility);
            motion?.removeEventListener("change", onMotion);
          })
      );
    })
);
