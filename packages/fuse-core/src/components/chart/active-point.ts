/**
 * A cartesian or polar Root's active point, who moved it, the series focus, the pin and the
 * dismissed slot. Each transition returns a patch in slot indices, or `null` for no write.
 * React's store and fuse-effect's cores derive the dismissal and pending default on each write.
 * The caller resolves the current slot and stores the next one by index or by x.
 */
import type { ActiveSource } from "./chart-store";

type Point = {
  readonly active: number | null;
  readonly source: ActiveSource | null;
  readonly near: number | null;
  readonly pinned: boolean;
  readonly dismissed: number | null;
};

/** The fields a reader writes before the chart derives the dismissal and pending default. */
export type Patch = Partial<Point>;

type Stored = Pick<Point, "source" | "dismissed"> & { readonly defaultPending: boolean };
type Pin = Pick<Point, "active" | "pinned">;

/**
 * The fields each write derives. A keyboard step, a pin or another slot reopens the tooltip.
 * Dismissing a default that the caller derives at read time clears `active` while the stored
 * source stays `null`, so naming `active` also ends the wait for the default.
 */
export function derive(state: Stored, patch: Patch): Stored {
  const reopened =
    patch.source === "keyboard" ||
    patch.pinned === true ||
    (patch.active !== undefined && patch.active !== null && patch.active !== state.dismissed);
  const source = patch.source === undefined ? state.source : patch.source;
  return {
    source,
    defaultPending: state.defaultPending && source === state.source && patch.active === undefined,
    dismissed: patch.dismissed !== undefined ? patch.dismissed : reopened ? null : state.dismissed,
  };
}

/** Whether the default still applies. A polar default follows its item when the index changes. */
export function defaultApplies(
  state: Pick<Stored, "defaultPending" | "source">,
  follow: "follow" | "pending"
): boolean {
  return state.defaultPending || (follow === "follow" && state.source === "default");
}

/** Escape, an outside press or a second press closes the tooltip and keeps its slot closed under the pointer. */
export function dismiss({ active, pinned }: Pin): Patch | null {
  return active === null && !pinned
    ? null
    : { active: null, source: null, near: null, pinned: false, dismissed: active };
}

/** A press pins its slot. Pressing the pinned slot dismisses it. */
export function press(state: Pin, slot: number, reason: "plot" | "keyboard"): Patch | null {
  return state.pinned && state.active === slot
    ? dismiss(state)
    : { active: slot, source: reason === "plot" ? "pointer" : "keyboard", pinned: true };
}

/** Enter or Space on a cartesian option keeps its slot active even when it unpins. */
export function togglePin(state: Pick<Point, "pinned">, slot: number): Patch {
  return { active: slot, source: "keyboard", pinned: !state.pinned };
}

/** Focus entry and keyboard steps show the option's slot and series, or all series for `-1`. */
export function focus(slot: number, series: number): Patch {
  return { active: slot, source: "keyboard", near: series === -1 ? null : series };
}

/** A new tap, a press outside the chart or a reader leaving the plot ends a dismissal. */
export function reopen(state: Pick<Point, "dismissed">): Patch | null {
  return state.dismissed === null ? null : { dismissed: null };
}

/** Focus leaving releases a keyboard or pinned point unless a tap moved focus. */
export function blur(
  state: Pick<Point, "source" | "pinned" | "dismissed">,
  { tapped }: { readonly tapped: boolean }
): Patch | null {
  return !tapped && (state.source === "keyboard" || state.pinned)
    ? { active: null, source: null, near: null, pinned: false }
    : reopen(state);
}

/**
 * Data that empties shows no point, so its pin and its source go with it, and a hover opens once the
 * data fills again. A default keeps its source, so a polar default comes back with its item. The
 * active point may be a slot or an x, because emptied data has no slot to resolve an x to.
 */
export function empty({
  active,
  pinned,
  source,
}: Pick<Point, "pinned" | "source"> & { readonly active: unknown }): Patch | null {
  return active === null && !pinned
    ? null
    : { active: null, source: source === "default" ? source : null, near: null, pinned: false };
}

/** A pointer that leaves a mark clears only its own unpinned point. */
export function leave(state: Pick<Point, "source" | "pinned">): Patch | null {
  return state.source === "pointer" && !state.pinned ? { active: null, source: null, near: null } : null;
}

/** A pin holds and a dismissed slot stays closed. Over no slot, the pointer leaves its point. */
export function hover(
  state: Pick<Point, "source" | "pinned" | "dismissed">,
  hit: { readonly slot: number | null; readonly near: number | null }
): Patch | null {
  if (hit.slot === null) return leave(state);
  return state.pinned || state.dismissed === hit.slot
    ? null
    : { active: hit.slot, source: "pointer", near: hit.near };
}
