"use client";

// The part of a calendar Root that every selection model shares: today from the clock, the view
// kept in step with `visibleMonths` and the bounds, and moving focus and the view by keyboard and
// month button. A Root adds how a day is selected and, in a picker, where its value puts the view,
// in `use-view-follows-value.ts`.

import { useLayoutEffect, useMemo, useRef } from "react";
import type { RefObject } from "react";

import { activeElementFrom, deepActiveElement } from "@elmeragroup/fuse-core/dom/active-element";
import { containsAcrossShadowRoots, isElement } from "@elmeragroup/fuse-core/dom/dom-node";

import { temporal } from "../../temporal/temporal";
import { today as readToday } from "../../temporal/today";
import { createChangeEventDetails } from "./calendar-change-details";
import type { CalendarChangeEventDetails } from "./calendar-change-details";
import type { CalendarActions, CalendarSettings, CalendarSharedState } from "./calendar-context";
import { canPage, clampDay, monthsShowing, movedDay, openView, pageTarget, showsDay } from "./calendar-dates";
import type { DayBounds, OpenedView } from "./calendar-dates";
import type { CalendarStore } from "./calendar-store";

/** The gestures that change the visible months. */
export type CalendarVisibleRangeChangeReason = "increment-press" | "decrement-press" | "keyboard";

/** What `onVisibleRangeChange` receives beside the new first month. */
export type CalendarVisibleRangeChangeEventDetails =
  CalendarChangeEventDetails<CalendarVisibleRangeChangeReason>;

/**
 * Called when the visible months change. Canceling the change keeps the months shown: a month button
 * press does nothing, and a key that would page leaves focus on the day it was on.
 */
export type CalendarVisibleRangeChangeHandler = (
  start: Temporal.PlainYearMonth,
  details: CalendarVisibleRangeChangeEventDetails
) => void;

/**
 * The shared state a Root starts from, before it reads the clock. It is the focus and view where its
 * value or default value opens them, or nothing to show yet when the Root starts empty.
 *
 * @param view - Where the value opens the Root, from `openView` or `openRangeView`, or `null` when
 *   the Root starts empty.
 * @returns The state.
 */
export function initialSharedState(view: OpenedView | null): CalendarSharedState {
  return {
    ...(view ?? { focused: null, visible: null }),
    today: null,
    focusRequest: false,
    gridFocused: false,
    paged: false,
  };
}

/**
 * The element focus is on in a document, or its body when nothing is: what a blur with no
 * related target leaves focused, and what a disabled day's lost focus falls back to.
 */
function focusedElement(ownerDocument: Document): Element {
  return deepActiveElement(ownerDocument) ?? ownerDocument.body;
}

/**
 * Whether focus on `active` still counts as the calendar's: inside the Root, or dropped to the
 * body, as a day disabled under focus drops it.
 */
function stillHeld(root: HTMLElement, active: Element): boolean {
  return active === root.ownerDocument.body || containsAcrossShadowRoots(root, active);
}

/**
 * Whether a day has keyboard focus that is still the calendar's. A change of the focused day
 * then moves DOM focus to the new day, which keeps it inside the calendar.
 *
 * @param state - The Root's state.
 * @param root - The Root's element, or `null` before it mounts.
 * @returns Whether focus follows the focused day.
 */
export function holdsDayFocus(state: CalendarSharedState, root: HTMLElement | null): boolean {
  return state.gridFocused && (root === null || stillHeld(root, focusedElement(root.ownerDocument)));
}

/** The milliseconds from now until `day` ends in `timeZone`. */
function untilDayEnds(day: Temporal.PlainDate, timeZone: string): number {
  return day.add({ days: 1 }).toZonedDateTime(timeZone).epochMilliseconds - Date.now();
}

/**
 * Shows a day under the given bounds and moves the tab stop and DOM focus to it, paging the view
 * when the day is outside the visible months. It reports a page through `onVisibleRangeChange`
 * with the reason `"keyboard"`; canceling it leaves the state as it was.
 *
 * @param date - The day, inside `bounds`.
 * @param bounds - The bounds the page keeps the view inside, which may be narrower than the
 *   Root's, such as a range's while the user is choosing it.
 * @param event - The DOM event behind the move.
 * @param trigger - The element the gesture happened on.
 * @returns `false` when the page was canceled or the calendar shows no months yet.
 */
export type CalendarShowDay = (
  date: Temporal.PlainDate,
  bounds: DayBounds,
  event: Event,
  trigger: Element
) => boolean;

/** The navigation a Root gets from `useCalendarNavigation`. */
export type CalendarNavigation = {
  /** The actions the shared parts call, which the Root puts on their context. */
  readonly actions: CalendarActions;
  /**
   * Shows a day, paging if needed. It is the transition behind every keyboard move, for the Root's
   * own use.
   */
  readonly showDay: CalendarShowDay;
};

/**
 * The navigation every calendar Root shares.
 *
 * The hook reads today in a layout effect, never while rendering, so a server render shows no today
 * and matches the first client render; a calendar with neither a value nor a default value
 * shows its months from that effect on. It re-reads at the next midnight in `timeZone` and when
 * the page becomes visible again, so a calendar left open overnight moves its today marking.
 *
 * @template S - The Root's state.
 * @param store - The Root's store.
 * @param settings - The Root's resolved props.
 * @param timeZone - The zone today is read in.
 * @param onVisibleRangeChange - The Root's `onVisibleRangeChange`, read when called.
 * @param rootRef - The Root's element. The hook rereads today's date when the Root's document
 *   becomes visible, and keeps focus when it realigns the view.
 * @returns The parts' actions and `showDay`; both are stable for the Root's lifetime.
 */
export function useCalendarNavigation<S extends CalendarSharedState>(
  store: CalendarStore<S>,
  settings: CalendarSettings,
  timeZone: string | undefined,
  onVisibleRangeChange: CalendarVisibleRangeChangeHandler | undefined,
  rootRef: RefObject<HTMLElement | null>
): CalendarNavigation {
  const latest = useRef({ settings, onVisibleRangeChange });
  useLayoutEffect(() => {
    latest.current = { settings, onVisibleRangeChange };
  });

  // The bounds and month count are read when the clock is, through `latest` (assigned by the
  // effect above, which runs first), since only a view not yet opened needs them: a change to
  // either is the re-align effect's to handle, and keeps the timer and the listener.
  useLayoutEffect(() => {
    const zone = timeZone ?? temporal().Now.timeZoneId();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      const now = readToday(zone);
      const state = store.get();
      let next = state.today?.equals(now) === true ? state : { ...state, today: now };
      if (next.visible === null) {
        const { bounds, visibleMonths } = latest.current.settings;
        next = { ...next, ...openView(now, visibleMonths, bounds) };
      }
      store.set(next);
      clearTimeout(timer);
      timer = setTimeout(refresh, Math.max(0, untilDayEnds(now, zone)));
    };
    // The Root's own document, so a calendar rendered into a frame follows that frame's tab
    // (Base UI #4412).
    const ownerDocument = rootRef.current?.ownerDocument ?? document;
    const onVisibilityChange = () => {
      if (ownerDocument.visibilityState === "visible") {
        refresh();
      }
    };
    refresh();
    ownerDocument.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      clearTimeout(timer);
      ownerDocument.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [store, timeZone, rootRef]);

  // A new month count or new bounds re-align the view around the focused day, as React Aria does
  // when `visibleDuration` changes. The first run finds nothing to change. When the clamp moves
  // the focused day while a day held keyboard focus, the old day may just have been disabled,
  // which drops DOM focus to the body: focus follows to the clamped day. Focus the user moved
  // elsewhere stays there, and so does a request left from before focus moved away.
  const { bounds, visibleMonths } = settings;
  useLayoutEffect(() => {
    const state = store.get();
    if (state.focused === null || state.visible === null) {
      return;
    }
    const opened = openView(state.focused, visibleMonths, bounds);
    const { focused } = opened;
    const visible =
      state.visible.count === visibleMonths && showsDay(state.visible, focused)
        ? state.visible
        : opened.visible;
    const moved = !focused.equals(state.focused);
    if (visible === state.visible && !moved) {
      return;
    }
    const heldFocus = holdsDayFocus(state, rootRef.current);
    store.set({ ...state, focused, visible, focusRequest: heldFocus && (state.focusRequest || moved) });
  }, [store, bounds, visibleMonths, rootRef]);

  // Disabling the calendar takes focus off its day. The day asks for it back, so it takes focus once
  // the calendar is enabled. A press outside the calendar, or focus moving to anything that does not
  // hold it, ends that request, also when that focus is gone again by then. A pick must not end its
  // own: the second press of a double-click lands in the calendar, and a popup takes focus itself
  // when its day goes away.
  const { disabled } = settings;
  useLayoutEffect(() => {
    const root = rootRef.current;
    const held = store.get();
    if (!disabled || root === null || !holdsDayFocus(held, root)) {
      return;
    }
    store.set({ ...held, focusRequest: true });
    const { ownerDocument } = root;
    const leave = (event: Event) => {
      const path = event.composedPath();
      const [target] = path;
      const own =
        event.type === "focusin"
          ? isElement(target) && containsAcrossShadowRoots(target, root)
          : path.includes(root);
      if (own) {
        return;
      }
      store.set({ ...store.get(), gridFocused: false, focusRequest: false });
    };
    ownerDocument.addEventListener("focusin", leave, true);
    ownerDocument.addEventListener("pointerdown", leave, true);
    return () => {
      ownerDocument.removeEventListener("focusin", leave, true);
      ownerDocument.removeEventListener("pointerdown", leave, true);
    };
  }, [store, disabled, rootRef]);

  // The day that took focus last. While a request names another day, that day has not taken it yet.
  const reached = useRef<Temporal.PlainDate | null>(null);

  return useMemo((): CalendarNavigation => {
    /** Calls `onVisibleRangeChange`, reporting whether the change stands. */
    const reportVisible = (
      start: Temporal.PlainYearMonth,
      reason: CalendarVisibleRangeChangeReason,
      event: Event,
      trigger: Element
    ): boolean => {
      const details = createChangeEventDetails(reason, event, trigger, {});
      latest.current.onVisibleRangeChange?.(start, details);
      return !details.isCanceled;
    };
    const showDay: CalendarShowDay = (date, dayBounds, event, trigger) => {
      const state = store.get();
      if (state.visible === null) {
        return false;
      }
      const visible = monthsShowing(state.visible, date, latest.current.settings.pageBehavior, dayBounds);
      const pages = visible !== state.visible;
      if (pages && !reportVisible(visible.start, "keyboard", event, trigger)) {
        return false;
      }
      // Read again: the handler may have set the value in `flushSync`, which is in the store by now.
      const after = store.get();
      store.set({ ...after, focused: date, visible, focusRequest: true, paged: after.paged || pages });
      return true;
    };
    // Every day button this Root has mounted. A blur between days moves focus from one of them to
    // another. A day stays in it when its ref detaches: a consumer's ref can change on every render,
    // and React then detaches a day before the layout effects of the days ahead of it run.
    const days = new WeakSet<Element>();
    /** Records that focus went to `target`, which drops a focus request unless `target` is a day. */
    const leaveFor = (target: Element) => {
      if (days.has(target)) {
        return;
      }
      const state = store.get();
      if (state.gridFocused || state.focusRequest) {
        store.set({ ...state, gridFocused: false, focusRequest: false });
      }
    };
    const actions: CalendarActions = {
      registerDay(button) {
        days.add(button);
        // Without a cleanup, the merged ref would call this with `null` on detach.
        return () => undefined;
      },
      focusDay(date) {
        reached.current = date;
        const state = store.get();
        if (state.focused?.equals(date) === true && state.gridFocused) {
          return;
        }
        store.set({ ...state, focused: date, gridFocused: true });
      },
      takeFocus(day) {
        const active = activeElementFrom(day);
        // Focus around the day fell back there when the last day lost it: to the body, or to a
        // popup, which takes focus itself.
        if (active === null || days.has(active) || containsAcrossShadowRoots(active, day)) {
          // A day that had focus before is no new place to show, so the page keeps its scroll position.
          const again = reached.current !== null && store.get().focused?.equals(reached.current) === true;
          day.focus({ preventScroll: again });
          return;
        }
        leaveFor(active);
      },
      blurTo(left, next) {
        if (next !== null) {
          leaveFor(next);
          return;
        }
        // A blur with no related target is a click on blank space, the window losing focus, or the
        // focused day removed by a month remount, whose replacement takes focus in a layout effect.
        // On the next frame, focus that went to nothing with the day still in the page and its
        // window still focused has left the calendar. A Suspense boundary around the calendar hides
        // the day in place of removing it when the month a key pages to suspends, so a hidden day
        // keeps the request until the requested day renders and decides in `takeFocus`.
        const { ownerDocument } = left;
        // Read as the blur arrives. WebKit blurs a day that is disabled under focus, and that day's
        // request waits for the calendar. A calendar that is disabled after the blur, by an app that
        // saves as the user leaves, has lost its focus to the user.
        const { disabled: disabledFirst } = latest.current.settings;
        ownerDocument.defaultView?.requestAnimationFrame(() => {
          if (!left.isConnected || !ownerDocument.hasFocus()) {
            return;
          }
          const { focused, focusRequest } = store.get();
          if (focusRequest && disabledFirst) {
            return;
          }
          const waiting =
            focusRequest && reached.current !== null && focused?.equals(reached.current) !== true;
          if (waiting && left.getClientRects().length === 0) {
            return;
          }
          leaveFor(focusedElement(ownerDocument));
        });
      },
      move(move, event, trigger) {
        const { settings: current } = latest.current;
        const state = store.get();
        if (current.disabled || state.focused === null) {
          return;
        }
        showDay(clampDay(movedDay(state.focused, move), current.bounds), current.bounds, event, trigger);
      },
      page(step, event, trigger) {
        const { settings: current } = latest.current;
        const state = store.get();
        if (
          current.disabled ||
          state.focused === null ||
          state.visible === null ||
          !canPage(state.visible, step, current.bounds)
        ) {
          return;
        }
        const size = current.pageBehavior === "visible" ? current.visibleMonths : 1;
        const target = pageTarget(state.visible, state.focused, step, size, current.bounds);
        const reason = step === 1 ? "increment-press" : "decrement-press";
        if (!reportVisible(target.visible.start, reason, event, trigger)) {
          return;
        }
        store.set({
          // Read again, as in `showDay`.
          ...store.get(),
          visible: target.visible,
          focused: target.focused,
          focusRequest: false,
          paged: true,
        });
      },
    };
    return { actions, showDay };
  }, [store]);
}
