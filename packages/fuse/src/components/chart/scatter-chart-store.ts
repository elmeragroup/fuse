"use client";

/**
 * A scatter Root's external store for state that changes at pointer or key rate: the active point,
 * who moved it, the series focus, the pin, a dismissal and the status message. Marks never
 * subscribe to it. Root writes the active point onto its own element and the active dot follows it
 * outside React, and only the parts that print the active point read it through a selector, so a
 * pointer move over one point commits nothing.
 */
import { useSyncExternalStore } from "react";

import type { ScatterModel } from "@elmeragroup/fuse-core/components/chart/layout/scatter-model";
import {
  scatterCarry,
  scatterDismiss,
  scatterEnter,
  scatterHover,
  scatterLeave,
  scatterPress,
  scatterRelease,
  scatterReopen,
  scatterStep,
  scatterTogglePin,
  scatterWalkStart,
} from "@elmeragroup/fuse-core/components/chart/scatter-chart-store";
import type { ScatterWalk } from "@elmeragroup/fuse-core/components/chart/scatter-chart-store";

import type { DrawGate } from "./chart-draw-gate";
import { createDrawGate } from "./chart-draw-gate";
import { createTapLift } from "./chart-tap-lift";
import type { TapLift } from "./chart-tap-lift";

/**
 * The pointer and key rate state. Every point is an id in `model`, the model the store last
 * carried its state into, and a reader in a later model's render carries it through `carryWalk`.
 */
export type ScatterSnapshot = ScatterWalk & {
  /** Where Root's entrance is, which `chart-entrance.ts` moves on. */
  readonly phase: "waiting" | "started";
  /** The latest status message, with a counter so a repeat announces again. */
  readonly announcement: { readonly text: string; readonly count: number };
  /**
   * The kind of pointer the reader last used over the plot or its popup, or null before any. It
   * changes with the pointer, whether or not the active point does, so the popup lets taps through
   * from the first touch.
   */
  readonly input: string | null;
};

/** The pointer's last position over the plot and its type, in client pixels. */
export type TrackedPointer = { readonly x: number; readonly y: number; readonly type: string };

/**
 * The store one scatter Root owns. Every write is a named transition that reads the snapshot at
 * write time, carries it into the caller's model first and sets only the fields it owns, so no
 * caller spreads a snapshot it read earlier or holds a point id across a model change. Each
 * transition below says what it changes.
 */
export type ScatterStore = {
  /** The state the store started with, which the server and a hydrating part read. */
  readonly initial: ScatterSnapshot;
  readonly get: () => ScatterSnapshot;
  readonly subscribe: (listener: () => void) => () => void;
  /** Whether the plot's parts may draw. */
  readonly drawing: DrawGate;
  /** The touch or pen lift that just acted, and whether a press on the plot or the popup moves focus. */
  readonly lift: TapLift;
  /** The pointer's last position over the plot and its type. It is no state and notifies no one. */
  readonly pointer: () => TrackedPointer | null;
  /** The entrance's transition, which `chart-entrance.ts` runs. It owns `phase`. */
  readonly set: (patch: { readonly phase: ScatterSnapshot["phase"] }) => void;
  /**
   * Carries the walk into a new model, which Root runs after a data update. When the active point
   * has no counterpart there, nothing shows, so the pin and the source go with it.
   */
  readonly carry: (model: ScatterModel) => void;
  /**
   * A pointer over a point, or over none for -1. A pin holds, a point whose tooltip was dismissed
   * stays closed, and another point ends the dismissal. Over none, only the pointer's own point
   * clears.
   */
  readonly hover: (model: ScatterModel, point: number) => void;
  /**
   * The transition for a pointer that leaves the plot. Its own unpinned point clears, and so does a
   * dismissal.
   */
  readonly leave: () => void;
  /** A keyboard step to a place and a series focus, which the point there takes. */
  readonly step: (model: ScatterModel, place: number, focus: number) => void;
  /** The transition for focus that enters the plot. The place's point shows. */
  readonly enter: (model: ScatterModel) => void;
  /** The transition for Enter or Space. The place's point shows, pinned, or unpinned when it was. */
  readonly togglePin: (model: ScatterModel) => void;
  /**
   * A tap or a click on a point pins it. On the pinned point, or on none for -1, it takes the one
   * dismissal.
   */
  readonly press: (model: ScatterModel, point: number) => void;
  /**
   * The one dismissal: an outside press, a second tap on the pinned point, Escape and Base UI's own
   * dismissal all close the tooltip and unpin it at once, and the point stays closed under the
   * pointer.
   */
  readonly dismiss: (model: ScatterModel) => void;
  /** The transition for focus that leaves the plot. A keyboard or pinned point clears. */
  readonly release: () => void;
  /** A new touch ends a dismissal, so a third tap on a point opens it again. So does a press outside. */
  readonly reopen: () => void;
  /** Records the pointer's position and type. It owns `input`, which it writes when the type changes. */
  readonly track: (x: number, y: number, type: string) => void;
  readonly announce: (text: string) => void;
};

/**
 * Creates a scatter Root's store.
 *
 * @param model - The model Root first renders, whose first walk point the option names.
 * @returns The store.
 */
export function createScatterStore(model: ScatterModel): ScatterStore {
  const initial: ScatterSnapshot = {
    ...scatterWalkStart(model),
    phase: "waiting",
    announcement: { text: "", count: 0 },
    input: null,
  };
  let state = initial;
  let last: TrackedPointer | null = null;
  const listeners = new Set<() => void>();
  const write = (next: ScatterSnapshot): void => {
    // Every field counts, so no change of the model, the place or a later field is dropped.
    // SAFETY: Object.keys of a snapshot yields its own fields.
    const fields = Object.keys(next) as (keyof ScatterSnapshot)[];
    if (fields.every((field) => Object.is(next[field], state[field]))) return;
    state = next;
    for (const listener of listeners) listener();
  };
  const store: ScatterStore = {
    initial,
    drawing: createDrawGate(),
    lift: createTapLift(),
    pointer: () => last,
    get: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set({ phase }) {
      write({ ...state, phase });
    },
    carry(to) {
      write(scatterCarry(state, to));
    },
    hover(to, point) {
      write(scatterHover(state, to, point));
    },
    leave() {
      write(scatterLeave(state));
    },
    step(to, place, focus) {
      write(scatterStep(state, to, place, focus));
    },
    enter(to) {
      write(scatterEnter(state, to));
    },
    togglePin(to) {
      write(scatterTogglePin(state, to));
    },
    press(to, point) {
      write(scatterPress(state, to, point));
    },
    dismiss(to) {
      write(scatterDismiss(state, to));
    },
    release() {
      write(scatterRelease(state));
    },
    reopen() {
      write(scatterReopen(state));
    },
    track(x, y, type) {
      last = { x, y, type };
      write({ ...state, input: type });
    },
    announce(text) {
      write({ ...state, announcement: { text, count: state.announcement.count + 1 } });
    },
  };
  return store;
}

/**
 * Reads one value of the store. The server and hydration snapshot reads the initial state.
 *
 * @param store - The Root's store.
 * @param select - Picks the value. Return a primitive, so equal values skip the render.
 * @returns The selected value.
 */
export function useScatterStore<T>(store: ScatterStore, select: (snapshot: ScatterSnapshot) => T): T {
  return useSyncExternalStore(
    store.subscribe,
    () => select(store.get()),
    () => select(store.initial)
  );
}
