"use client";

import { createContext, use, useCallback, useEffect, useState } from "react";
import type { RefCallback } from "react";

import { watchPresses } from "@elmeragroup/fuse-core/dom/press-layout-hold";

const NOTHING_ELSE = (): boolean => false;

/**
 * The ref of a field root that holds its block size through a press outside it that would blur a
 * control inside it, until that press's click has run, so a message the blur shows or changes
 * cannot move the pressed control before the release. The root registers while it is attached.
 * Package-private. The root's recipe takes `pressLayoutHoldClass`.
 *
 * @param alsoOwns - Whether a node outside the root counts as inside it, such as a node in a
 *   popup the root portals elsewhere. A press there starts no hold, and focus there counts as
 *   focus in the root. Pass a stable function.
 * @returns The callback ref to merge onto the root element.
 */
export function usePressLayoutHold(
  alsoOwns: (node: Node) => boolean = NOTHING_ELSE
): RefCallback<HTMLElement> {
  return useCallback(
    (root: HTMLElement | null) => (root === null ? undefined : watchPresses({ root, alsoOwns })),
    [alsoOwns]
  );
}

/** Adds what else a held root owns until the returned call. */
type AddPressHoldOwner = (owns: (node: Node) => boolean) => () => void;

/** The nearest `Field.Root`'s `AddPressHoldOwner`, for a part inside it that portals a popup. */
export const PressHoldOwnerContext = createContext<AddPressHoldOwner | null>(null);

/** A press layout hold that the parts inside its root extend through `PressHoldOwnerContext`. */
export type ExtensiblePressLayoutHold = {
  /** The callback ref to merge onto the root element. */
  readonly ref: RefCallback<HTMLElement>;
  /** The value to provide through `PressHoldOwnerContext`. */
  readonly addOwner: AddPressHoldOwner;
};

/**
 * `usePressLayoutHold` for a root whose parts may render a popup elsewhere, such as a date
 * picker's calendar inside a `Field.Root`. Package-private.
 *
 * @returns The root's ref and the value its parts register their popups through.
 */
export function useExtensiblePressLayoutHold(): ExtensiblePressLayoutHold {
  const [owners] = useState(() => new Set<(node: Node) => boolean>());
  const alsoOwns = useCallback((node: Node) => [...owners].some((owns) => owns(node)), [owners]);
  const ref = usePressLayoutHold(alsoOwns);
  const addOwner = useCallback<AddPressHoldOwner>(
    (owns) => {
      owners.add(owns);
      return () => {
        owners.delete(owns);
      };
    },
    [owners]
  );
  return { ref, addOwner };
}

/**
 * Makes the nearest `Field.Root`'s press layout hold count `owns` as inside the root while the
 * calling part is mounted: a press there starts no hold, and focus there counts as focus in the
 * root. Outside a `Field.Root` it does nothing. Package-private.
 *
 * @param owns - Whether a node belongs to the part, such as a node in its portaled popup. Pass a
 *   stable function.
 */
export function usePressHoldOwner(owns: (node: Node) => boolean): void {
  const addOwner = use(PressHoldOwnerContext);
  useEffect(() => addOwner?.(owns), [addOwner, owns]);
}
