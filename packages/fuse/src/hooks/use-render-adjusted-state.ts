"use client";

import { useReducer } from "react";
import type { Dispatch, SetStateAction } from "react";

function isComputed<S, A extends readonly unknown[]>(
  value: S | ((...args: A) => S)
): value is (...args: A) => S {
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- `useState` tells a value from a function the same way
  return typeof value === "function";
}

function applyAction<S>(state: S, action: SetStateAction<S>): S {
  return isComputed(action) ? action(state) : action;
}

function initialState<S>(initial: S | (() => S)): S {
  return isComputed(initial) ? initial() : initial;
}

/**
 * State a component sets both during render and outside it, such as in an event or an effect. The
 * hook is package-private and takes the same arguments as `useState`.
 *
 * React keeps the last state it rendered on a queue that the committed render and a pending one
 * share. A set during render writes there, and the write stays when React discards the render, as
 * when a transition suspends. A `useState` setter called outside render may compute its result from
 * that state at once. It then drops an update that seems to change nothing, or applies an updater to
 * state that never committed. In React 19, the only version Fuse supports, a `useReducer` dispatch
 * never reads that state: React applies each update when it renders, to the state that render
 * starts from.
 *
 * Setting the state it already has therefore renders the component once more before React stops,
 * where `useState` may skip that render. State set only during render, or never during render, keeps
 * `useState`. The `fuse/render-adjusted-state` lint rule checks which cells need this hook.
 *
 * @template S - The state.
 * @param initial - The first state, or a function that returns it.
 * @returns The state and its setter, whose identity never changes.
 */
export function useRenderAdjustedState<S>(initial: S | (() => S)): [S, Dispatch<SetStateAction<S>>] {
  return useReducer<S, S | (() => S), [SetStateAction<S>]>(applyAction, initial, initialState);
}
