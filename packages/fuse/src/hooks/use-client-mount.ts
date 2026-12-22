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
  const client = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false
  );
  const [first] = useState(client);
  return first;
}

/** A store subscription for a value that never changes after hydration. */
export function subscribeNever(): () => void {
  return () => undefined;
}
