"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ReactElement, ReactNode } from "react";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";

import { skeletonRevealStrings } from "@elmeragroup/fuse-core/components/skeleton/intl/index";
import { INPUT_WINDOW_MS } from "@elmeragroup/fuse-core/components/skeleton/skeleton-reveal-plan";
import type { SkeletonRevealMode } from "@elmeragroup/fuse-core/components/skeleton/skeleton-reveal-plan";
import { windowOf } from "@elmeragroup/fuse-core/dom/dom-node";
import { RevealMotion } from "@elmeragroup/fuse-core/dom/skeleton/skeleton-reveal-motion";
import type { PaneKind } from "@elmeragroup/fuse-core/dom/skeleton/skeleton-reveal-motion";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { useLocalizedStrings } from "../../hooks/use-localized-strings";
import { useReducedMotion } from "../../hooks/use-reduced-motion";
import { useRenderAdjustedState } from "../../hooks/use-render-adjusted-state";
import { SkeletonPane } from "./skeleton-pane";
import { PaneExclusion } from "./skeleton-reveal-exclusion";

/** Props every form of `SkeletonReveal` takes. */
export type SkeletonRevealSharedProps = Omit<useRender.ComponentProps<"div">, "children"> & {
  /**
   * How content replaces the skeleton. `smart`, the default, holds a client skeleton back 150 ms
   * so a fast load never shows one, lands content at once over a skeleton that was up only a
   * moment or while someone scrolls or types, crossfades a refetch and small content, and brings
   * larger content in row by row. `together` crossfades it all at once; `sequence` brings each
   * piece in by its place, top to bottom and then a little left to right.
   */
  reveal?: SkeletonRevealMode;
  /**
   * The text a screen reader reads while loading, in place of the skeleton, such as "Loading
   * invoices".
   * The root is `aria-busy` meanwhile. Defaults to the locale dictionary's "Loading".
   */
  label?: string;
  /**
   * Called once content has come in over a skeleton and finished arriving. A reveal interrupted by
   * loading again, or by unmounting, does not call it. One that Suspense or a hidden `Activity`
   * interrupted, or that came due while hidden, finishes at once when the reveal shows again and
   * calls it then; one that a later load replaced while hidden does not.
   */
  onReveal?: () => void;
};

/** Props for `SkeletonReveal` around plain children, which draw their own skeleton while `loading`. */
export type SkeletonRevealChildrenProps = SkeletonRevealSharedProps & {
  /** Whether the reveal shows the skeleton drawn from `children` instead of `children` themselves. */
  loading: boolean;
  /** The content, which the skeleton is drawn from while `loading`. */
  children: ReactNode;
  data?: never;
  sample?: never;
};

/**
 * Props for `SkeletonReveal` around data. `children` renders it, and the skeleton is drawn from
 * that render of the data on screen, the last data shown or `sample`.
 *
 * @template T - The data the children render.
 */
export type SkeletonRevealDataProps<T> = SkeletonRevealSharedProps & {
  /** The data to show. The skeleton shows while it is `null` or `undefined`. */
  data: T | null | undefined;
  /** The stand-in for `data` that draws the skeleton before any data has loaded. */
  sample?: T;
  /** Whether the skeleton also shows over `data`, as for a refetch. It is drawn from the data on screen. */
  loading?: boolean;
  /**
   * Renders the data, or the stand-in the skeleton is drawn from: the data on screen, the last data
   * shown, or `sample`. While loading, the content renders unseen, and the skeleton draws a bar over
   * each line of its text and a block over each control, avatar, badge or image. The skeleton takes
   * the content's exact space, so the page does not move when the data arrives. When the content
   * is taller or shorter than its skeleton, the root eases to the new height, at once under reduced
   * motion.
   *
   * The skeleton is hidden from screen readers and inert, and the content can take focus once it
   * replaces the skeleton. Form controls in the skeleton are neither submitted nor validated with
   * their form, and Fuse overlays in it, such as a Dialog left open, do not open. Keep any custom
   * portal in the content closed while it loads. Before the page hydrates, the skeleton strikes a
   * thick bar through each line of text. Mark custom markup with `data-skeleton="block"` to draw it
   * as one block, or with `data-skeleton="ignore"` to leave it and everything inside it out.
   *
   * Fuse calls it each time the parent renders the reveal, when the skeleton and the content swap,
   * and when a context it reads with `use` changes. While loading with no data, last data or
   * `sample`, Fuse draws three lines of text instead and does not call it. A pane on its way out
   * keeps what it last drew until a context it reads changes.
   */
  children: (data: T) => ReactNode;
};

/**
 * Props for `SkeletonReveal`: plain children with `loading`, or `data` with a render function.
 *
 * @template T - The data the children render, in the data form.
 */
export type SkeletonRevealProps<T = unknown> = SkeletonRevealChildrenProps | SkeletonRevealDataProps<T>;

/** What a pane draws: plain children, or the render function and the value it renders. */
type Drawing<T> =
  | { readonly node: ReactNode }
  | { readonly render: (value: T) => ReactNode; readonly value: T };

/**
 * The render function's output for one value. Calling the function here, not in the reveal, puts
 * the contexts it reads with `use` on this component, so a context change renders it again while
 * the reveal's props stay the same. It adds no DOM.
 */
function RenderedData<T>({
  render,
  value,
}: {
  readonly render: (value: T) => ReactNode;
  readonly value: T;
}): ReactNode {
  return render(value);
}

/**
 * The node a pane renders. For a render function it is a new element that calls it, so React renders
 * the function again only for a new element or a context it reads.
 */
function draw<T>(drawing: Drawing<T>): ReactNode {
  return "node" in drawing ? drawing.node : <RenderedData render={drawing.render} value={drawing.value} />;
}

/** Which pane a reveal shows, its inputs, and what the planner needs to know of it. */
type PaneView<T> = {
  readonly kind: PaneKind;
  readonly drawing: Drawing<T>;
  /** Whether a skeleton is drawn over the data on screen. */
  readonly refetch: boolean;
  /** The data a content pane shows, kept so a reload's skeleton has its exact shape. */
  readonly shown: { readonly value: T } | null;
};

/** A pane that has stopped being current. It keeps the node it last rendered while it leaves. */
type LeavingPane = {
  readonly id: number;
  readonly kind: PaneKind;
  readonly node: ReactNode;
  readonly refetch: boolean;
};

type RevealState<T> = {
  readonly current: {
    readonly id: number;
    readonly kind: PaneKind;
    /**
     * Whether this content pane replaced a skeleton, decided when the pane is created. The reveal
     * owes `onReveal` once for it, whatever the effects saw of the panes in between.
     */
    readonly overSkeleton: boolean;
  };
  readonly exiting: readonly LeavingPane[];
  /** The last data shown, so a reload's skeleton has its exact shape. */
  readonly last: { readonly value: T } | null;
};

function isDataForm<T>(props: SkeletonRevealProps<T>): props is SkeletonRevealDataProps<T> {
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- the prop forms differ only in children's type
  return typeof props.children === "function";
}

/** Three lines of text, for a skeleton with no data, last data or sample to draw from. */
const FALLBACK_LINES = (
  <div className="flex flex-col gap-2 py-1">
    <div data-skeleton="block" className="h-3 w-full rounded-md" />
    <div data-skeleton="block" className="h-3 w-11/12 rounded-md" />
    <div data-skeleton="block" className="h-3 w-3/5 rounded-md" />
  </div>
);

/**
 * The dictionary's "Loading", read only without a `label`, so a labeled reveal needs no
 * LocaleProvider.
 */
function DefaultLabel(): ReactNode {
  return useLocalizedStrings(skeletonRevealStrings).format("loading");
}

const subscribeNothing = (): (() => void) => () => undefined;

/** Whether this render is on the server or hydrates its markup. It is `false` for a client render. */
function useServerRendered(): boolean {
  return useSyncExternalStore(
    subscribeNothing,
    () => false,
    () => true
  );
}

/**
 * The inputs of the pane the props ask for: the content, or a skeleton drawn from the data on
 * screen, the last data shown, the sample or the plain children. It renders nothing.
 */
function viewOf<T>(props: SkeletonRevealProps<T>, last: RevealState<T>["last"]): PaneView<T> {
  if (!isDataForm(props)) {
    return {
      kind: props.loading ? "skeleton" : "content",
      drawing: { node: props.children },
      refetch: false,
      shown: null,
    };
  }
  const { data } = props;
  if (data !== null && data !== undefined) {
    const drawing = { render: props.children, value: data };
    return props.loading === true
      ? { kind: "skeleton", drawing, refetch: true, shown: null }
      : { kind: "content", drawing, refetch: false, shown: { value: data } };
  }
  const standIn = last === null ? props.sample : last.value;
  return {
    kind: "skeleton",
    drawing: standIn === undefined ? { node: FALLBACK_LINES } : { render: props.children, value: standIn },
    refetch: false,
    shown: null,
  };
}

/** The reveal's panes for this render, and how its effects let leaving panes go. */
type RevealPanes = {
  /** The pane on screen, with the node it renders. */
  readonly current: RevealState<unknown>["current"] & { readonly node: ReactNode };
  /** The panes on their way out, oldest first, each with the node it last rendered. */
  readonly exiting: readonly LeavingPane[];
  /** Drops every leaving pane at once. */
  readonly clearExiting: () => void;
  /** Drops the leaving pane with this id once its exit has finished. */
  readonly removeExiting: (id: number) => void;
};

/** The node the current pane drew, with the pane and the props it drew it for. */
type DrawnPane = {
  readonly paneId: number;
  readonly props: object;
  readonly node: ReactNode;
  /** Whether that pane drew a skeleton over the data on screen. */
  readonly refetch: boolean;
};

/**
 * The pane state, and the node the current pane drew. A swap moves the current pane into the exiting
 * list with that node, during render. The last data shown stays inside, for a reload's skeleton.
 */
function useRevealPanes<T>(props: SkeletonRevealProps<T>): RevealPanes {
  // The exit callbacks below also set this state, after a commit, so the panes of a render React
  // discarded must not reach them.
  const [state, setState] = useRenderAdjustedState<RevealState<T>>(() => ({
    current: { id: 0, kind: viewOf(props, null).kind, overSkeleton: false },
    exiting: [],
    last: null,
  }));
  const [drawn, setDrawn] = useState<DrawnPane | null>(null);
  const view = viewOf(props, state.last);

  let next = state;
  if (view.kind !== state.current.kind) {
    // The leaving pane keeps the node it last drew, not what these props would render: the children
    // or render function may have changed with the data.
    next = {
      ...state,
      current: {
        id: state.current.id + 1,
        kind: view.kind,
        overSkeleton: view.kind === "content" && state.current.kind === "skeleton",
      },
      exiting: [
        ...state.exiting,
        {
          id: state.current.id,
          kind: state.current.kind,
          node: drawn?.node,
          refetch: drawn?.refetch === true,
        },
      ],
    };
  }
  // Object.is, so data such as NaN that is never === itself still settles.
  if (view.shown !== null && (next.last === null || !Object.is(next.last.value, view.shown.value))) {
    next = { ...next, last: view.shown };
  }
  if (next !== state) setState(next);

  // The current pane draws anew for new props or a new pane, as each pane needs its own node, and
  // reuses its node otherwise. React renders again at once with the update set here and the same
  // props, so that pass reuses the node and settles without another commit. React drops the update
  // with a render it discards, such as a transition that suspended, so `drawn` holds only a node a
  // commit put on screen. A leaving pane renders that same element, so React skips rendering it
  // again and its children keep the props they last had, while a context it reads still renders it.
  let node = drawn?.node;
  if (drawn === null || drawn.paneId !== next.current.id || drawn.props !== props) {
    node = draw(view.drawing);
    setDrawn({ paneId: next.current.id, props, node, refetch: view.refetch });
  }

  const clearExiting = useCallback(() => {
    setState((latest) => ({ ...latest, exiting: [] }));
  }, [setState]);
  const removeExiting = useCallback(
    (id: number) => {
      setState((latest) => ({ ...latest, exiting: latest.exiting.filter((pane) => pane.id !== id) }));
    },
    [setState]
  );

  return {
    current: { ...next.current, node },
    exiting: next.exiting,
    clearExiting,
    removeExiting,
  };
}

/**
 * A loading skeleton drawn from the real content, which reveals the content over it. The skeleton
 * is a layer of bones measured from the content rendered unseen. Form controls in content on its
 * way out are not submitted or validated either, though they show the form's errors, and Fuse
 * overlays there open no popup, focus trap or scroll lock. Without JavaScript the skeleton also
 * covers media until its bones are measured.
 *
 * @template T - The data the children render, in the data form.
 * @param props - `loading` and plain children, or `data`, `sample` and a render function, with the
 *   reveal mode, label, `onReveal` and the root `div`'s props.
 * @returns The reveal root, with `data-slot="skeleton-reveal"`.
 */
export function SkeletonReveal<T>(props: SkeletonRevealProps<T>): ReactElement {
  const served = useServerRendered();
  const reducedMotion = useReducedMotion();
  const { current, exiting, clearExiting, removeExiting } = useRevealPanes(props);

  const { reveal = "smart", label, onReveal, className, render, ref, ...rest } = props;
  const { loading: _loading, data: _data, sample: _sample, children: _children, ...rootProps } = rest;

  const rootRef = useRef<HTMLDivElement | null>(null);
  const panes = useRef(new Map<number, HTMLDivElement>());
  const motion = useRef<RevealMotion | null>(null);
  const servedAtMount = useRef(served);
  const skeletonSince = useRef(0);
  const lastInput = useRef(Number.NEGATIVE_INFINITY);
  const onRevealRef = useRef(onReveal);
  const previousId = useRef(current.id);
  /** The content pane `onReveal` last reported, so each reveal reports once and only once. */
  const reportedId = useRef<number | null>(null);
  /** The content pane whose reveal has come in and reports once no leaving pane is left. */
  const dueReport = useRef<number | null>(null);
  /** How many panes the last commit left on their way out, which `onReveal` waits on. */
  const leavingCount = useRef(0);

  /**
   * Reports the due reveal once its pane is still the one on screen, the last commit left no
   * pane on its way out and no height ease is running, a retargeted one included, so `onReveal`
   * reads the page as it stays: the content alone, with the root at its final height. A reveal a
   * later swap replaced is dropped; one already reported is not reported again.
   */
  const reportWhenSettled = (): void => {
    const due = dueReport.current;
    if (due === null || leavingCount.current > 0 || motion.current?.easing === true) return;
    dueReport.current = null;
    if (due !== previousId.current || reportedId.current === due) return;
    reportedId.current = due;
    onRevealRef.current?.();
  };
  /** The owner the last swap or recovery ran under; a different one means the effects came back. */
  const swapOwner = useRef<RevealMotion | null>(null);
  /** Set while the owner's effects were just torn down, until the next microtask. */
  const maybeRemount = useRef(false);
  const currentId = current.id;
  const currentKind = current.kind;

  useLayoutEffect(() => {
    onRevealRef.current = onReveal;
  });

  // The motion owner lives while the root's effects do: unmounting stops every animation it
  // started, so nothing settles into an `onReveal` or a state update afterwards. Suspense hiding
  // the reveal, or a hidden Activity, destroys the effects too while the DOM and state stay; the
  // swap below recovers what the old owner left when the effects come back.
  //
  // StrictMode's development effect cycle also destroys and recreates them, and the swap below
  // must not take that for a resume, or the first client skeleton would skip its hold. The two
  // differ in time: React runs StrictMode's cleanup and second setup within one commit, before
  // any microtask, while a resume always lands in a later commit. So a teardown marks the next
  // owner as a possible remount, and a microtask clears the mark: an owner created while it is
  // still set is StrictMode's re-run, and one created after is a real resume.
  useLayoutEffect(() => {
    // A height ease that ends may be the last thing a due reveal waits on.
    const owner = new RevealMotion(() => reportWhenSettled());
    motion.current = owner;
    return () => {
      owner.dispose();
      if (motion.current === owner) motion.current = null;
      maybeRemount.current = true;
      queueMicrotask(() => {
        maybeRemount.current = false;
      });
    };
  }, []);

  const paneRef =
    (id: number) =>
    (element: HTMLDivElement | null): void => {
      if (element === null) panes.current.delete(id);
      else panes.current.set(id, element);
    };

  // Input while a skeleton is up shows the content at once, so a user mid-gesture gets it. The
  // reveal listens in its own window, which is a same-origin frame's for a reveal rendered into one.
  useEffect(() => {
    const root = rootRef.current;
    if (currentKind !== "skeleton" || root === null) return undefined;
    const view = windowOf(root);
    const note = (): void => {
      lastInput.current = performance.now();
    };
    // By the unmount, a frame's window may show another document. The window keeps these listeners
    // when that document replaced the initial about:blank, and any call on it throws when that
    // document is cross-origin. Aborting the signal removes them without calling the window.
    const listening = new AbortController();
    const options = { passive: true, capture: true, signal: listening.signal } as const;
    for (const type of ["wheel", "touchmove", "keydown"] as const) view.addEventListener(type, note, options);
    return () => {
      listening.abort();
    };
  }, [currentKind]);

  // A pane swap: the pane that was current has just moved into the exiting list. The same effect
  // brings in the reveal's first pane under its first owner. It also runs whenever the reveal's
  // effects come back under a new owner, after Suspense or a hidden Activity, and then settles
  // straight to this commit's pane instead: nobody saw the motion the old owner was running, a
  // first skeleton's hold included, or a swap that came due while hidden, so none is replayed. A
  // first owner settles the same way when the panes changed before it existed, as in an Activity
  // that rendered hidden and took its data before it first showed. Every pane on its way
  // out goes at once, the root keeps its own height, which the old owner restored, and content on
  // screen that a skeleton was giving way to has come in, so it reports `onReveal` once. A reveal
  // that a later load replaced while hidden reports nothing.
  useLayoutEffect(() => {
    const owner = motion.current;
    if (owner !== null && swapOwner.current !== owner) {
      // A StrictMode re-run is the same first arrival; only a later owner is a resume.
      const firstArrival = swapOwner.current === null || maybeRemount.current;
      swapOwner.current = owner;
      const leavingId = previousId.current;
      previousId.current = currentId;
      // Panes that changed before any owner saw them, as in an Activity that rendered hidden and
      // took its data before it first showed: nobody saw that swap either.
      const swappedUnseen = leavingId !== currentId || exiting.length > 0;
      if (firstArrival && !swappedUnseen) {
        // The reveal's first pane: a skeleton the server rendered is already on screen; one the
        // client mounts is held back under `smart`. Only a first owner gets here, so a reveal that
        // shows again after Suspense or a hidden Activity never holds its skeleton again.
        if (currentKind !== "skeleton") return;
        // oxlint-disable-next-line react/purity -- this layout effect reads the clock after the commit, not during render
        skeletonSince.current = servedAtMount.current ? Number.NEGATIVE_INFINITY : performance.now();
        const skeleton = panes.current.get(currentId);
        if (skeleton !== undefined && !servedAtMount.current) owner.holdFirstSkeleton(skeleton, reveal);
        return;
      }
      if (exiting.length > 0) clearExiting();
      // Content on screen that replaced a skeleton, however many panes came and went unseen, has
      // come in; it reports once, unless its own reveal already did, after the cleanup commits.
      dueReport.current = current.overSkeleton && reportedId.current !== currentId ? currentId : null;
      return;
    }
    const leavingId = previousId.current;
    previousId.current = currentId;
    const root = rootRef.current;
    const incoming = panes.current.get(currentId);
    const leaving = panes.current.get(leavingId);
    const leavingPane = exiting.find((pane) => pane.id === leavingId);
    if (leavingId === currentId || owner === null || root === null) return;
    if (incoming === undefined || leaving === undefined || leavingPane === undefined) return;

    // oxlint-disable-next-line react/purity -- this layout effect reads the clock after the commit, not during render
    const now = performance.now();
    const shownMs = now - skeletonSince.current;
    if (currentKind === "skeleton") skeletonSince.current = now;
    const progress = owner.swap({
      root,
      mode: reveal,
      reducedMotion,
      incoming: { element: incoming, kind: currentKind },
      leaving: { element: leaving, kind: leavingPane.kind },
      history: {
        shownMs,
        recentInput: now - lastInput.current < INPUT_WINDOW_MS,
        refetch: leavingPane.kind === "skeleton" && leavingPane.refetch,
      },
    });
    // A label labels whatever element first holds its `for` id, so a leaving copy of a label would
    // also name the incoming content's control. The leaving pane never returns, and React writes `for`
    // again only when `htmlFor` changes, which a context change rendering the pane again does not do.
    for (const copy of leaving.querySelectorAll("label[for]")) copy.removeAttribute("for");
    const revealing = current.overSkeleton;
    void progress.entered.then((outcome) => {
      // Only a reveal that ran to its end and is still the pane on screen has come in. One cut
      // short by unmounting, Suspense or a hidden Activity reports when its effects come back.
      if (!revealing || outcome !== "completed" || owner.disposed) return;
      if (previousId.current !== currentId) return;
      dueReport.current = currentId;
      // The leaving panes may be gone already; otherwise the commit that removes them reports.
      reportWhenSettled();
    });
    void progress.exited.then(() => {
      if (owner.disposed) return;
      removeExiting(leavingId);
    });
    // Keyed on the pane id alone: a swap runs once per new pane.
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- the swap reads this render's panes once
  }, [currentId]);

  // After the swap above: the pane now on screen is tracked from this commit on, so the next swap
  // pins it to where it stood before the pane replacing it was inserted.
  useLayoutEffect(() => {
    const pane = panes.current.get(currentId);
    const root = rootRef.current;
    if (pane !== undefined && root !== null) motion.current?.track(pane, root);
  });

  // After every commit: a reveal that has come in reports once this commit has left no pane on
  // its way out, so `onReveal` sees the final layout.
  useLayoutEffect(() => {
    leavingCount.current = exiting.length;
    reportWhenSettled();
  });

  // A swap is under way while a pane is on its way out, from the commit that inserts the incoming
  // pane before the leaving one.
  const swapping = exiting.length > 0;
  const renderPane = (
    pane: { readonly id: number; readonly kind: PaneKind; readonly node: ReactNode },
    leavingNow: boolean
  ): ReactElement =>
    pane.kind === "skeleton" ? (
      <SkeletonPane
        key={pane.id}
        standIn={pane.node}
        paneRef={paneRef(pane.id)}
        leaving={leavingNow}
        served={served}
      />
    ) : (
      // While a swap is under way neither content pane anchors a scrolled ancestor's scroll:
      // inserting the incoming pane before the leaving one would otherwise scroll it by the incoming
      // pane's height. Settled content anchors as any content does. See `SkeletonPane`.
      <div
        key={pane.id}
        ref={paneRef(pane.id)}
        data-slot="skeleton-reveal-content"
        className={swapping ? "[overflow-anchor:none]" : undefined}>
        <PaneExclusion excluded={leavingNow && "leaving"}>{pane.node}</PaneExclusion>
      </div>
    );

  const loading = currentKind === "skeleton";
  return useRender({
    defaultTagName: "div",
    render,
    ref: ref === undefined ? rootRef : [rootRef, ref],
    props: {
      "data-slot": "skeleton-reveal",
      "aria-busy": loading,
      ...mergeProps<"div">(
        {
          className: cn("relative isolate", className),
          children: (
            <>
              {loading ? (
                <span data-slot="skeleton-reveal-label" className="sr-only">
                  {label ?? <DefaultLabel />}
                </span>
              ) : null}
              {/* One keyed list, so the current pane keeps its DOM as it moves into the exiting ones.
                  The current pane comes first, so ids in it resolve to its own elements, not to
                  copies in a pane on its way out; the newest leaving pane follows it, so no pane
                  that stays in the DOM is ever moved. Leaving panes stack by z-index. */}
              {[renderPane(current, false), ...exiting.toReversed().map((pane) => renderPane(pane, true))]}
            </>
          ),
        },
        rootProps
      ),
    },
  });
}

SkeletonReveal.displayName = "SkeletonReveal";
