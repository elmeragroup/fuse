"use client";

import { createContext, use, useEffect, useSyncExternalStore } from "react";
import type { RefObject } from "react";

import { useOverlayExcluded } from "../internal/overlay-exclusion";

/** What `useResolvedPortalContainer` subscribes to for the enclosing scope's element. */
type ScopeElementSource = {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => HTMLElement | null | undefined;
  getServerSnapshot: () => HTMLElement | null | undefined;
};

/**
 * One `ThemeScope`'s element as a store. The scope provides the store, never the element. A context
 * value that changes when the element attaches reaches Suspense boundaries that have not hydrated
 * yet, and React client-renders a boundary it cannot hydrate on the spot. That deletes the server's
 * markers for content that is still streaming.
 */
export type ThemeScopeContainerStore = ScopeElementSource & {
  getSnapshot: () => HTMLElement | null;
  /** Returns `null`. The server renders a scope without an element, so its overlays wait. */
  getServerSnapshot: () => null;
  /** The scope element's callback ref. */
  attach: (node: HTMLElement | null) => void;
  /**
   * Drops an element that was detached, never reattached and has left the document. React
   * deletes an element inside a hidden Suspense boundary without detaching its ref again, so
   * the scope calls this from a layout effect, which React runs again when the boundary reveals.
   */
  revalidate: () => void;
};

export function createThemeScopeContainerStore(): ThemeScopeContainerStore {
  let element: HTMLElement | null = null;
  // Set by a detach and cleared by any attach, so a detach React follows with an attach is never acted
  // on. A replacement, StrictMode's double attach and a reveal each do that.
  let detached = false;
  const listeners = new Set<() => void>();
  const publish = (next: HTMLElement | null) => {
    if (next === element) {
      return;
    }
    element = next;
    for (const listener of listeners) {
      listener();
    }
  };
  const revalidate = () => {
    if (detached && element !== null && !element.isConnected) {
      publish(null);
    }
  };
  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => element,
    getServerSnapshot: () => null,
    attach(node) {
      if (node !== null) {
        detached = false;
        publish(node);
        return;
      }
      // React detaches the ref when a Suspense boundary hides already-shown content and on
      // StrictMode's double attach, and keeps the element in both. Notifying there would
      // re-render inside the commit for every hide and reveal, which can feed an update loop,
      // so the element is dropped only if nothing reattached by the next microtask and it has
      // left the document; a hidden element stays connected.
      detached = true;
      queueMicrotask(revalidate);
    },
    revalidate,
  };
}

export const ThemeScopeContainerContext = createContext<ThemeScopeContainerStore | undefined>(undefined);

function noSubscription(): () => void {
  return () => undefined;
}

function noElement(): undefined {
  return undefined;
}

// Stands in for the scope when an explicit container wins or no scope encloses the overlay.
const NO_SCOPE: ScopeElementSource = {
  subscribe: noSubscription,
  getSnapshot: noElement,
  getServerSnapshot: noElement,
};

function isElementRef(
  value: HTMLElement | RefObject<HTMLElement | null>
): value is RefObject<HTMLElement | null> {
  return "current" in value && !("nodeType" in value);
}

// React sets a ref without telling anyone, and may do so in a commit that does not render the
// overlay. A container that mounts or is replaced changes the document's nodes, so every overlay
// with a container ref reads its ref again then. One observer serves them all.
const refReaders = new Set<() => void>();
let nodeObserver: MutationObserver | undefined;

function readRefsAgain(): void {
  for (const read of refReaders) {
    read();
  }
}

function subscribeToNodeChanges(read: () => void): () => void {
  refReaders.add(read);
  if (nodeObserver === undefined) {
    nodeObserver = new MutationObserver(readRefsAgain);
    nodeObserver.observe(document, { childList: true, subtree: true });
  }
  return () => {
    refReaders.delete(read);
    if (refReaders.size === 0) {
      nodeObserver?.disconnect();
      nodeObserver = undefined;
    }
  };
}

const lastElements = new WeakMap<RefObject<HTMLElement | null>, HTMLElement>();

/**
 * The element `ref` holds, or else the last one it held. React clears the ref while a Suspense
 * boundary or an Activity hides the element, and once the element unmounts. An open overlay stays
 * in that element, so it can also finish closing there. Base UI ends a close only on a mounted popup.
 */
function readContainerRef(ref: RefObject<HTMLElement | null>): HTMLElement | null {
  if (ref.current !== null) {
    lastElements.set(ref, ref.current);
  }
  return lastElements.get(ref) ?? null;
}

function noElementYet(): null {
  return null;
}

const CONTAINER_POLL_MS = 100;

/**
 * Reads the container refs every 100 ms while the calling component is mounted. React also attaches
 * a ref when it hydrates server HTML or shows an `Activity`, which adds and removes no node.
 * `OverlayPortal` calls it from inside a portal that waits for its container.
 */
export function useAwaitedContainer(): void {
  useEffect(() => {
    readRefsAgain();
    const timer = setInterval(readRefsAgain, CONTAINER_POLL_MS);
    return () => {
      clearInterval(timer);
    };
  }, []);
}

/**
 * Resolves the portal target for one overlay, in this order: an explicit `container` element or
 * ref, then the nearest `ThemeScope` element, then the primitive's default. The three return values
 * are the whole contract, and every overlay reads them the same way:
 *
 * - An `HTMLElement` means the overlay portals there.
 * - `null` means an explicit ref has never held an element, or an enclosing `ThemeScope` has none
 *   attached or its element left the document. The overlay shows nothing and waits, and it must never
 *   briefly escape to `document.body`. An element that a Suspense boundary only hides stays the
 *   target. An overlay that mounts in the same commit as its scope sees the element after that
 *   commit's passive effects, since the scope never updates state while it commits.
 * - `undefined` means there is no scope and no explicit container, so the primitive's own default,
 *   `document.body`, stays in place.
 *
 * React does not say when it sets a ref. The hook reads an explicit ref again after each render of
 * the overlay and after the document's nodes change. While a ref has never held an element,
 * `OverlayPortal` also has it read every 100 ms as long as Base UI mounts the portal. Once it has
 * held one, that element stays the target until the ref holds another, even after it left the
 * document. No timer runs then, so a new element that changes no node of the document waits for one
 * of the other reads: one inside a shadow root, whose nodes the document's observer does not see,
 * and one that was already on the page.
 *
 * Inside an overlay exclusion, which `internal/overlay-exclusion.ts` defines, it is always `null`.
 * Content that must open no overlay therefore mounts no popup, focus trap, backdrop or anchored
 * scroll lock.
 *
 * `OverlayPortal` is the one call site, and forwards the value to the primitive's portal. The hook
 * is package-private, and neither it nor the underlying context is exported.
 */
export function useResolvedPortalContainer(
  container?: HTMLElement | RefObject<HTMLElement | null>
): HTMLElement | null | undefined {
  const excluded = useOverlayExcluded();
  const store = use(ThemeScopeContainerContext);
  const ref = container !== undefined && isElementRef(container) ? container : undefined;
  const scope = container === undefined ? (store ?? NO_SCOPE) : NO_SCOPE;
  const attached = useSyncExternalStore(
    ref === undefined ? scope.subscribe : subscribeToNodeChanges,
    // React reads the snapshot again after a commit whose render passed a new function, as this one
    // is for a ref.
    ref === undefined ? scope.getSnapshot : () => readContainerRef(ref),
    ref === undefined ? scope.getServerSnapshot : noElementYet
  );
  const resolved = container === undefined || isElementRef(container) ? attached : container;

  // Content that must open no overlay, such as a SkeletonReveal's ghost, renders no portal.
  return excluded ? null : resolved;
}
