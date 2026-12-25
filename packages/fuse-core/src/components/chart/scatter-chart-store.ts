/**
 * A scatter Root's walk transitions: the active point, who moved it, the series focus, the pin and
 * a dismissal. Each transition is pure. It carries the state into the caller's model first and
 * sets only the fields it owns, so no caller spreads a state it read earlier or holds a point id
 * across a model change. React's store and fuse-effect's core both run them, and a state may carry
 * fields of its own, which every transition keeps.
 */
import { carryWalk } from "./layout/scatter-model";
import type { ScatterModel } from "./layout/scatter-model";

/** Who moved the active point. */
export type ScatterSource = "pointer" | "keyboard";

/** The walk's state. Every point is an id in `model`, the model the state was last carried into. */
export type ScatterWalk = {
  /** The model the state's ids belong to. */
  readonly model: ScatterModel;
  /** The active point's id, or null when nothing shows. */
  readonly active: number | null;
  /** The point the plot's option names, the keyboard's place, or null for an empty model. */
  readonly place: number | null;
  readonly source: ScatterSource | null;
  /** The focused series' index in config order, or -1 for all series. */
  readonly focus: number;
  /** Whether the tooltip and the active dot are pinned. */
  readonly pinned: boolean;
  /**
   * The point whose tooltip a dismissal closed, which a pointer over the same point does not
   * reopen, or null. Showing any point clears it, and a pointer that leaves the plot or a new touch
   * ends it.
   */
  readonly dismissed: number | null;
};

/**
 * The walk before any reader moves: nothing shows, and the place is the walk's first point.
 *
 * @param model - The model Root first renders.
 * @returns The starting walk.
 */
export function scatterWalkStart(model: ScatterModel): ScatterWalk {
  return {
    model,
    active: null,
    place: model.empty ? null : (model.order[0] ?? null),
    source: null,
    focus: -1,
    pinned: false,
    dismissed: null,
  };
}

/**
 * Carries the walk into a new model, which Root runs after a data update. When the active point
 * has no counterpart there, nothing shows, so the pin and the source go with it.
 *
 * @param state - The state now.
 * @param to - The model the caller draws.
 * @returns The state in `to`'s ids.
 */
export function scatterCarry<S extends ScatterWalk>(state: S, to: ScatterModel): S {
  if (state.model === to) return state;
  const walk = carryWalk(state.model, to, state);
  const lost = walk.active === null;
  return {
    ...state,
    ...walk,
    model: to,
    source: lost ? null : state.source,
    pinned: lost ? false : state.pinned,
  };
}

/** A point that shows, which ends any dismissal. */
function shown<S extends ScatterWalk>(now: S, active: number, source: ScatterSource): S {
  return { ...now, active, source, dismissed: null };
}

/** The one dismissal: the tooltip closes and unpins, and the point stays closed under the pointer. */
function closed<S extends ScatterWalk>(now: S): S {
  return now.active === null && !now.pinned
    ? now
    : { ...now, active: null, source: null, pinned: false, dismissed: now.active };
}

/**
 * A pointer over a point, or over none for -1. A pin holds, a point whose tooltip was dismissed
 * stays closed, and another point ends the dismissal. Over none, only the pointer's own point
 * clears.
 */
export function scatterHover<S extends ScatterWalk>(state: S, to: ScatterModel, point: number): S {
  const now = scatterCarry(state, to);
  if (now.pinned || point === now.dismissed) return now;
  if (point === -1) return now.source === "pointer" ? { ...now, active: null, source: null } : now;
  return shown(now, point, "pointer");
}

/** A pointer that leaves the plot. Its own unpinned point clears, and so does a dismissal. */
export function scatterLeave<S extends ScatterWalk>(state: S): S {
  const cleared = state.source === "pointer" && !state.pinned;
  return {
    ...state,
    active: cleared ? null : state.active,
    source: cleared ? null : state.source,
    dismissed: null,
  };
}

/** A keyboard step to a place and a series focus, which the point there takes. */
export function scatterStep<S extends ScatterWalk>(
  state: S,
  to: ScatterModel,
  place: number,
  focus: number
): S {
  return { ...shown(scatterCarry(state, to), place, "keyboard"), place, focus };
}

/** Focus that enters the plot. The place's point shows. */
export function scatterEnter<S extends ScatterWalk>(state: S, to: ScatterModel): S {
  const now = scatterCarry(state, to);
  return now.place === null ? now : shown(now, now.place, "keyboard");
}

/** Enter or Space. The place's point shows, pinned, or unpinned when it was. */
export function scatterTogglePin<S extends ScatterWalk>(state: S, to: ScatterModel): S {
  const now = scatterCarry(state, to);
  return now.place === null ? now : { ...shown(now, now.place, "keyboard"), pinned: !now.pinned };
}

/**
 * A tap or a click on a point pins it. On the pinned point, or on none for -1, it takes the one
 * dismissal.
 */
export function scatterPress<S extends ScatterWalk>(state: S, to: ScatterModel, point: number): S {
  const now = scatterCarry(state, to);
  if (point === -1 || (now.pinned && now.active === point)) return closed(now);
  return { ...shown(now, point, "pointer"), pinned: true };
}

/**
 * The one dismissal: an outside press, a second tap on the pinned point, Escape and the popup's own
 * dismissal all close the tooltip and unpin it at once, and the point stays closed under the
 * pointer.
 */
export function scatterDismiss<S extends ScatterWalk>(state: S, to: ScatterModel): S {
  return closed(scatterCarry(state, to));
}

/** Focus that leaves the plot. A keyboard or pinned point clears. */
export function scatterRelease<S extends ScatterWalk>(state: S): S {
  return state.source === "keyboard" || state.pinned
    ? { ...state, active: null, source: null, pinned: false }
    : state;
}

/** A new touch ends a dismissal, so a third tap on a point opens it again. So does a press outside. */
export function scatterReopen<S extends ScatterWalk>(state: S): S {
  return { ...state, dismissed: null };
}

/**
 * Above this many points a data update snaps the domains. Each glide frame redraws every path, and
 * past a few thousand points that costs more than the glide is worth.
 */
const GLIDE_LIMIT = 5_000;

/**
 * Whether a data update glides the domains to fit, from where they draw: only once the chart has
 * entered, from a model that drew points, under no reduced motion and up to 5,000 points.
 *
 * @param previous - The model the chart drew.
 * @param next - The update's model.
 * @param motion - Whether reduced motion is on and whether the entrance has started.
 * @returns Whether the domains glide.
 */
export function scatterGlides(
  previous: ScatterModel,
  next: ScatterModel,
  motion: { readonly reduced: boolean; readonly started: boolean }
): boolean {
  return !previous.empty && !motion.reduced && next.count <= GLIDE_LIMIT && motion.started;
}
