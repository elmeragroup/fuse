"use client";

import { useState, useSyncExternalStore } from "react";

/**
 * Whether this component first rendered in a browser mount, as opposed to on the server or while it
 * hydrated server HTML. The hook is package-private. The server and hydration snapshot is `false`,
 * and the first value stays for the component's life.
 *
 * @returns `true` for a component that mounted in the browser without server HTML.
 */
export function useClientMount(): boolean {
  const [first] = useState(useHydrated());
  return first;
}

/**
 * Whether React has attached to this component's elements, so their event handlers run. The hook is
 * package-private.
 *
 * @returns `false` on the server and while hydrating, then `true`. A component that mounts in the
 *   browser gets `true` from its first render.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false
  );
}

/** A store subscription for a value that never changes after hydration. */
export function subscribeNever(): () => void {
  return () => undefined;
}
