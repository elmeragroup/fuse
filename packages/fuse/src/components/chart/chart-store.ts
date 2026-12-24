"use client";

/**
 * Root's external store for state that changes at pointer or key rate. Marks never subscribe to
 * it. Root writes the active slot onto its own element and hands it to the followers of
 * `chart-followers.ts`, and only the parts that print the active point read it through a selector,
 * so a pointer move inside one slot commits nothing.
 *
 * The store also holds the phase of Root's entrance, which `chart-entrance.ts` moves on. A mark
 * reads it through `usePhase` as it draws, so a mark that draws while the entrance waits joins it,
 * and one that draws after it started snaps or fades in. The server and hydration snapshot is
 * `"waiting"`, so a hydrating mark matches the server HTML wherever its Suspense boundary resolves.
 */
import { useState, useSyncExternalStore } from "react";

import * as Point from "@elmeragroup/fuse-core/components/chart/active-point";
import type {
  ActiveSource,
  EmphasisEntry,
  EntrancePhase,
} from "@elmeragroup/fuse-core/components/chart/chart-store";
import { introFor } from "@elmeragroup/fuse-core/components/chart/chart-store";
import { trackPointer } from "@elmeragroup/fuse-core/components/chart/layout/pointer-speed";
import type { TrackedPointer } from "@elmeragroup/fuse-core/components/chart/layout/pointer-speed";

import { subscribeNever } from "../../hooks/use-client-mount";
import { createDrawGate } from "./chart-draw-gate";
import type { DrawGate } from "./chart-draw-gate";
import { createTapLift } from "./chart-tap-lift";
import type { TapLift } from "./chart-tap-lift";

/** The pointer and key rate state. */
export type ChartSnapshot = {
  readonly phase: EntrancePhase;
  /** The active slot, or null when nothing shows. */
  readonly active: number | null;
  readonly source: ActiveSource | null;
  /**
   * Whether a default slot may still turn active. The first write that names `active` or changes
   * `source` ends the wait.
   */
  readonly defaultPending: boolean;
  /** The key nearest the pointer, or the focused key of the series cycle, by config order. */
  readonly near: number | null;
  /** Whether the tooltip and crosshair are pinned. */
  readonly pinned: boolean;
  /**
   * The slot whose tooltip a dismissal closed, which a pointer over the same slot does not reopen,
   * or null. A keyboard step or another slot clears it.
   */
  readonly dismissed: number | null;
  /** Whether the pointer is inside the tooltip popup, which freezes the active slot. */
  readonly frozen: boolean;
  /** The latest status message, with a counter so a repeat announces again. */
  readonly announcement: { readonly text: string; readonly count: number };
  /**
   * The emphasized slots each Bar registered after it mounted, by config key. The server and a
   * hydrating option hold none, and the word arrives in the update that registration triggers.
   */
  readonly emphasis: { readonly [key: string]: EmphasisEntry };
  /**
   * The kind of pointer the user last used over the plot, or `null` before any. `track` writes it
   * whenever it changes, whether or not the active slot does. So the popup lets taps through to the
   * plot from the first touch, even one on the slot a mouse already shows.
   */
  readonly input: string | null;
  /**
   * How many option moves a key has made. The key handler counts its move in the same write, so a
   * reader tells a key step from focus, a clamp for new data or any other write by a change of it.
   */
  readonly keySteps: number;
};

/** A write to the store. The store derives `defaultPending` itself. */
export type ChartPatch = Partial<Omit<ChartSnapshot, "defaultPending">>;

/** The store of one Root. */
export type ChartStore = {
  /** The state the store started with, which the server and a hydrating part read. */
  readonly initial: ChartSnapshot;
  readonly get: () => ChartSnapshot;
  readonly set: (patch: ChartPatch | null) => void;
  /**
   * How many writes have named `active`, counted whether or not they changed it. A Root compares
   * the count across a commit to tell an active slot written for the new model, as a focus from a
   * ref or a child's layout effect writes it, from one written for the model before.
   */
  readonly activeWrites: () => number;
  /**
   * Closes the tooltip, unpins it and hides the crosshair. Returns whether there was a point
   * or pin to dismiss, so an unused Escape can propagate.
   */
  readonly dismiss: () => boolean;
  readonly announce: (text: string) => void;
  readonly subscribe: (listener: () => void) => () => void;
  /**
   * The pointer's last position over the plot, in client pixels. It is no state and notifies no
   * one. The tooltip reads it to tell a move toward its popup from a scrub across it.
   */
  readonly pointer: () => TrackedPointer | null;
  /**
   * Records the pointer's position over the plot at an event's time stamp, which `pointer` returns
   * with the speed of its recent moves. It writes `input` when the type changes.
   */
  readonly track: (x: number, y: number, type: string, time: number) => void;
  /** Whether the plot's parts may draw, which `openDrawing` sets once. */
  readonly drawing: DrawGate;
  /** The touch or pen lift that just acted, and whether a press on the plot or the popup moves focus. */
  readonly lift: TapLift;
};

const INITIAL: ChartSnapshot = {
  phase: "waiting",
  active: null,
  source: null,
  defaultPending: true,
  near: null,
  pinned: false,
  dismissed: null,
  frozen: false,
  announcement: { text: "", count: 0 },
  emphasis: {},
  input: null,
  keySteps: 0,
};

/**
 * Creates a Root's store.
 *
 * @param defaultActive - The slot active before any pointer or key moves, from `defaultActiveX`.
 * @returns The store.
 */
export function createChartStore(defaultActive: number | null = null): ChartStore {
  const initial: ChartSnapshot =
    defaultActive === null
      ? INITIAL
      : { ...INITIAL, active: defaultActive, source: "default", defaultPending: false };
  let state = initial;
  let activeWrites = 0;
  const listeners = new Set<() => void>();
  // SAFETY: `Object.keys` reads a literal object that has exactly the `ChartSnapshot` fields.
  const keys = Object.keys(INITIAL) as (keyof ChartSnapshot)[];
  let last: TrackedPointer | null = null;
  return {
    initial,
    activeWrites: () => activeWrites,
    drawing: createDrawGate(),
    lift: createTapLift(),
    pointer: () => last,
    track(x, y, type, time) {
      last = trackPointer(last, x, y, type, time);
      if (type !== state.input) this.set({ input: type });
    },
    get: () => state,
    set(patch) {
      if (patch === null) return;
      if (patch.active !== undefined) activeWrites += 1;
      const next: ChartSnapshot = {
        ...state,
        ...patch,
        ...Point.derive(state, patch),
      };
      if (keys.every((key) => Object.is(next[key], state[key]))) return;
      state = next;
      for (const listener of listeners) listener();
    },
    dismiss() {
      const patch = Point.dismiss(state);
      if (patch === null) return false;
      this.set({ ...patch, frozen: false });
      return true;
    },
    announce(text) {
      this.set({ announcement: { text, count: state.announcement.count + 1 } });
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** The active slot, series and source a Root last painted, which its store subscriber compares. */
export type PaintedStep = readonly [
  active: number | null,
  near: number | null,
  source: ChartSnapshot["source"],
];

/**
 * The step a Root paints for a snapshot. A Root records it at every paint, its commits' included. A
 * hide under `<Activity>` or Suspense disconnects the subscriber and clears the point, and the
 * reveal paints that in a commit, so a record left at the old step would skip the next paint of it.
 */
export function stepOf({ active, near, source }: ChartSnapshot): PaintedStep {
  return [active, near, source];
}

/**
 * Makes a Root's default slot active while `defaultApplies` holds and the model holds the slot.
 * Each Root finds the slot in its own model and calls this from its model effect. It records the step as painted before the
 * write notifies the store's subscribers. Root's subscriber then paints no reader step for it,
 * which would glide the followers as a pointer does, and Root paints the slot as part of the
 * commit right after.
 *
 * The surface selects the boolean from `defaultApplies` before looking up the slot. Selecting
 * the slot would hide a reader's move while the committed model lacks the default. A pending
 * render that brings the slot into the model could then commit the stale default.
 *
 * @param store - The Root's store.
 * @param painted - The Root's last painted step.
 * @param slot - The default slot in the current model, or null while the model does not hold it.
 * @param follow - Whether an active default follows its item into each new model.
 */
export function applyDefault(
  store: ChartStore,
  painted: { current: PaintedStep },
  slot: number | null,
  follow: "follow" | "pending"
): void {
  if (slot === null || !Point.defaultApplies(store.get(), follow)) return;
  painted.current = [slot, store.get().near, "default"];
  store.set({ active: slot, source: "default" });
}

/**
 * Moves the active slot to its place in a new model, or lets go of the point when the model holds
 * none. It records the step as painted before the write, as `applyDefault` does, because the carry
 * is part of the commit and no reader's step.
 *
 * @param store - The Root's store.
 * @param painted - The Root's last painted step.
 * @param slot - The active slot in the new model, or null when the model has no slot.
 * @param series - The place in the new model of the series the point names, or null when it names
 *   none. Left out, the point keeps its index.
 */
export function carryActive(
  store: ChartStore,
  painted: { current: PaintedStep },
  slot: number | null,
  series: number | null = store.get().near
): void {
  const state = store.get();
  const patch = slot === null ? Point.empty(state) : { active: slot, near: series };
  if (patch === null) return;
  painted.current = stepOf({ ...state, ...patch });
  store.set(patch);
}

/**
 * Reads one value of the store. The server and hydration snapshot reads the initial state.
 *
 * @param store - The Root's store.
 * @param select - Picks the value. Return a primitive, so equal values skip the render.
 * @returns The selected value.
 */
export function useChartStore<T>(store: ChartStore, select: (snapshot: ChartSnapshot) => T): T {
  return useSyncExternalStore(
    store.subscribe,
    () => select(store.get()),
    () => select(store.initial)
  );
}

/**
 * What a mark's intro reads of its Root's store: the phase now and the phase the server and a
 * hydrating mark read. Chart's and ScatterChart's stores both hold it.
 */
export type PhaseSource = {
  readonly initial: { readonly phase: EntrancePhase };
  readonly get: () => { readonly phase: EntrancePhase };
};

/**
 * Root's entrance phase as a mark draws now. Root moves it outside any render, and no mark renders
 * again for it, so a mark reads where the entrance is in each render it draws in. Hydration reads
 * `"waiting"`, as the server did.
 *
 * @param store - The Root's store.
 * @returns The phase.
 */
export function usePhase(store: PhaseSource): EntrancePhase {
  return useSyncExternalStore(
    subscribeNever,
    () => store.get().phase,
    () => store.initial.phase
  );
}

/**
 * What a mark writes on `data-intro` for its life, by the one rule every mark follows. While it
 * hydrates it matches the server, which read the entrance waiting. In the first render it draws in
 * it keeps what `introFor` says from Root's live phase, so a mark that draws while the entrance
 * waits joins it, and one that first draws after the entrance started, as a series whose Suspense
 * boundary hydrates late, takes its place at once. A bar or a dot mounts only once it draws, so
 * it keeps the value of its first render, which is the same rule.
 *
 * @param store - The Root's store.
 * @param kind - The commit the mark renders in.
 * @param entrance - Whether Root has an entrance.
 * @param drawn - Whether the mark draws in this render, which a measured plot and an open draw gate
 *   allow.
 * @returns The attribute's value, or undefined to write none.
 */
export function useIntro(
  store: PhaseSource,
  kind: "initial" | "data" | "range",
  entrance: boolean,
  drawn: boolean
): "fade" | "none" | undefined {
  return useKeptIntro(introFor(usePhase(store), kind, entrance), drawn);
}

/**
 * The `data-intro` value of a mark's first drawn render, as `useIntro` keeps it, from the value
 * `introFor` gives the current render.
 *
 * @param live - What `introFor` says for this render.
 * @param drawn - Whether the mark draws in this render.
 * @returns The attribute's value, or undefined to write none.
 */
export function useKeptIntro(live: "fade" | "none" | undefined, drawn: boolean): "fade" | "none" | undefined {
  // Null until the mark first draws. Undefined is a value it can keep.
  const [kept, setKept] = useState<"fade" | "none" | undefined | null>(null);
  if (kept !== null) return kept;
  if (drawn) setKept(live);
  return live;
}
