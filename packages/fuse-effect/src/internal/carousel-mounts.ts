// The Carousel's DOM work, as two mounts that report into the component's messages. The viewport's
// mount runs core's engine, React Fuse's own, unchanged: it measures the scroll-snap viewport,
// reports the slides in view and the page a scroll lands on, and scrolls to the page the consumer
// holds. The root's mount runs rotation: it reads hover, keyboard focus, the document's visibility
// and the motion preference, and counts out each page's delay.
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Mount from "effect/ui/Mount";

import { createCarouselEngine } from "@elmeragroup/fuse-core/dom/carousel/carousel-engine";
import type { CarouselEngine, CarouselSnapshot } from "@elmeragroup/fuse-core/dom/carousel/carousel-engine";
import {
  hoveredNow,
  keyboardFocusInside,
  keyboardFocusedElement,
  stillKeyboardFocused,
} from "@elmeragroup/fuse-core/dom/carousel/carousel-rotation-focus";
import { isHTMLElement, isNode } from "@elmeragroup/fuse-core/dom/dom-node";

import { CarouselMessage, CarouselOrientation } from "./carousel-model";

const SLIDE = '[data-slot="carousel-slide"]';
const VIEWPORT = '[data-slot="carousel-viewport"]';

/**
 * The viewport's slides in document order: the slides whose nearest viewport is this one, so the
 * slides of a carousel nested in a slide stay that carousel's.
 */
const slidesOf = (viewport: HTMLElement): ReadonlyArray<HTMLElement> =>
  Array.from(viewport.querySelectorAll(SLIDE)).filter(
    (slide): slide is HTMLElement =>
      isHTMLElement(slide) && slide.parentElement?.closest(VIEWPORT) === viewport
  );

const ViewportArgs = {
  index: Schema.Finite,
  settled: Schema.Finite,
  orientation: CarouselOrientation,
  /** The `seq` of the press or turn waiting for a measurement, or 0 with none. */
  pending: Schema.Finite,
};

/**
 * Runs core's engine on the viewport. The engine reads its slides from a set this mount keeps
 * equal to the slides in the viewport: a mutation observer created before the engine's refills it,
 * and runs first, so the engine's own reconciliation after a change already counts the new slides.
 * A new `index` or `settled` is the commit React Fuse's Root makes, and a new orientation makes a
 * new engine, as React Fuse's does. A new `pending` measures first, as React Fuse's Root does before
 * it resolves a press, and sends `Resolved` with the fresh page count.
 */
export const TrackViewport = Mount.makeStream(
  "Fuse.Carousel.TrackViewport",
  { args: ViewportArgs },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (node: unknown, args, changes) =>
    Stream.callback<CarouselMessage>((queue) => {
      if (!(node instanceof HTMLElement)) return Effect.void;
      const viewport = node;
      const send = (message: CarouselMessage) => Queue.offerUnsafe(queue, message);
      const members = new Set<HTMLElement>();
      const refill = (): ReadonlyArray<HTMLElement> => {
        const slides = slidesOf(viewport);
        members.clear();
        for (const slide of slides) members.add(slide);
        return slides;
      };
      const report = (snapshot: CarouselSnapshot) =>
        send(
          CarouselMessage.Measured({
            pageCount: snapshot.pages.positions.length,
            slideCount: snapshot.slides.length,
            leading: [...snapshot.pages.leadingSlides],
            slides: slidesOf(viewport).map((slide) => ({
              number: snapshot.numbers.get(slide) ?? null,
              visible: snapshot.visible.has(slide),
            })),
          })
        );
      // The drawn slide that holds `target`, by its place among the viewport's slides.
      const slideHolding = (target: EventTarget | null): number | null => {
        if (!isNode(target)) return null;
        const place = slidesOf(viewport).findIndex((slide) => slide.contains(target));
        return place < 0 ? null : place;
      };
      const onFocusIn = (event: FocusEvent) =>
        send(CarouselMessage.FocusedSlide({ slide: slideHolding(event.target) }));
      const onFocusOut = (event: FocusEvent) => {
        if (slideHolding(event.relatedTarget) === null) send(CarouselMessage.FocusedSlide({ slide: null }));
      };
      const view = viewport.ownerDocument.defaultView;
      const observer = view === null ? null : new view.MutationObserver(() => refill());
      let current = args;
      let engine: CarouselEngine | null = null;
      const start = () => {
        engine = createCarouselEngine(viewport, current.orientation, members, {
          onSnapshot: report,
          onPage: (page, pageCount) => send(CarouselMessage.Scrolled({ page, pageCount })),
          onInteract: () => send(CarouselMessage.Interacted()),
          onSettle: () => send(CarouselMessage.Settled()),
        });
        refill();
        engine.commit({ index: current.index, settled: current.settled });
      };
      const follow = (next: typeof args) => {
        const reoriented = next.orientation !== current.orientation;
        const previous = current.pending;
        current = next;
        if (reoriented) {
          engine?.destroy();
          start();
        } else {
          refill();
          engine?.commit({ index: next.index, settled: next.settled });
        }
        if (next.pending !== 0 && next.pending !== previous) {
          send(CarouselMessage.Resolved({ seq: next.pending, pageCount: engine?.refresh() ?? 0 }));
        }
      };
      return Effect.acquireRelease(
        Effect.sync(() => {
          observer?.observe(viewport, { childList: true, subtree: true });
          viewport.addEventListener("focusin", onFocusIn);
          viewport.addEventListener("focusout", onFocusOut);
          start();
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
 * pauses rotation, and keyboard focus already inside stops it. While `running`, each page's delay
 * ends in `Rotated`, counted afresh whenever the page, the page count or the delay changes.
 */
export const TrackRotation = Mount.makeStream(
  "Fuse.Carousel.TrackRotation",
  { args: RotationArgs },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (node: unknown, args, changes) =>
    Stream.callback<CarouselMessage>((queue) => {
      if (!(node instanceof HTMLElement)) return Effect.void;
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
            ? setTimeout(() => send(CarouselMessage.Rotated()), current.delay)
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
