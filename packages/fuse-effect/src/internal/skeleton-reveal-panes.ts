import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";

import { INPUT_WINDOW_MS } from "@elmeragroup/fuse-core/components/skeleton/skeleton-reveal-plan";
import { isHTMLElement, isHTMLElementNamed, windowOf } from "@elmeragroup/fuse-core/dom/dom-node";
import { measurePane, watchPane } from "@elmeragroup/fuse-core/dom/skeleton/skeleton-pane";
import {
  detachListedControls,
  RadioIsolation,
} from "@elmeragroup/fuse-core/dom/skeleton/skeleton-pane-exclusion";
import { GHOST_ATTRIBUTE, RevealMotion } from "@elmeragroup/fuse-core/dom/skeleton/skeleton-reveal-motion";

import type { TagBuilder } from "./styled";

const Mode = Schema.Literals(["smart", "together", "sequence"]);
const Kind = Schema.Literals(["skeleton", "content"]);

/** One pane: its id, which keys it, what it shows, and what the planner needs to know of it. */
const Pane = Schema.Struct({
  id: Schema.Finite,
  kind: Kind,
  /** Whether this content pane replaced a skeleton, which owes `Revealed` once it is in. */
  overSkeleton: Schema.Boolean,
  /** Whether this skeleton pane was drawn over data on screen. */
  refetch: Schema.Boolean,
});
type Pane = typeof Pane.Type;

const PanesProps = Schema.Struct({
  loading: Schema.Boolean,
  reveal: Schema.optional(Mode),
  refetch: Schema.optional(Schema.Boolean),
});
type PanesProps = typeof PanesProps.Type;

/**
 * The pane on screen and the panes on their way out, oldest first, and the content pane on screen
 * whose radios have moved into groups of their own, ready to leave.
 */
const PanesModel = Schema.Struct({
  current: Pane,
  exiting: Schema.Array(Pane),
  isolated: Schema.NullOr(Schema.Finite),
});
type PanesModel = typeof PanesModel.Type;

const PanesMessage = UiSchema.TaggedEnum({
  Swapped: { current: Pane },
  Exited: { id: Schema.Finite },
  Isolated: { id: Schema.Finite },
  Restored: { id: Schema.Finite },
  Revealed: {},
});
type PanesMessage = typeof PanesMessage.Type;

/** What the reveal tells its consumer: content came in over a skeleton and finished arriving. */
export const SkeletonRevealEvents = UiSchema.TaggedEnum({ Revealed: {} });

const paneFor = (props: PanesProps, id: number, previous: Pane | null): Pane => {
  const kind = props.loading ? "skeleton" : "content";
  return {
    id,
    kind,
    overSkeleton: kind === "content" && previous?.kind === "skeleton",
    refetch: kind === "skeleton" && props.refetch === true,
  };
};

/**
 * The panes this render draws. Once the props ask for the other kind of pane, the render draws a
 * new current pane before the one that was current, which leaves, so the swap's mount finds both
 * in the commit that brings the new one in, and `Swapped` then records what the render drew.
 *
 * Content on screen gives way to a skeleton one render later: this render only asks its pane to
 * move its radios into groups of their own, and once `Isolated` records that, the next render
 * inserts the skeleton. The ghost's copy of a checked radio, inserted into the same group, would
 * otherwise uncheck the radio the content still shows. `isolating` names the pane asked.
 */
const panesOf = (model: PanesModel, props: PanesProps) => {
  const kind = props.loading ? "skeleton" : "content";
  const { current, exiting } = model;
  if (kind === current.kind) return { current, exiting, isolating: null };
  if (current.kind === "content" && model.isolated !== current.id) {
    return { current, exiting, isolating: current.id };
  }
  return {
    current: paneFor(props, current.id + 1, current),
    exiting: [...exiting, current],
    isolating: null,
  };
};

const TrackRevealArgs = {
  id: Schema.Finite,
  kind: Kind,
  overSkeleton: Schema.Boolean,
  refetch: Schema.Boolean,
  leaving: Schema.Finite,
  reveal: Mode,
};
type TrackRevealArgs = Schema.Struct<typeof TrackRevealArgs>["Type"];

/**
 * The id of each pane element a reveal drew, which the pane's own mount records. The root finds its
 * panes by these ids, so an element of the consumer's in the root is never taken for a pane.
 */
const paneIds = new WeakMap<Element, number>();

/**
 * The root's pane with an id.
 *
 * @param root - The reveal's root.
 * @param id - The pane's id.
 * @returns The pane element, or `undefined` while it is not drawn.
 */
const paneIn = (root: HTMLElement, id: number): HTMLElement | undefined =>
  [...root.children].find((child): child is HTMLElement => isHTMLElement(child) && paneIds.get(child) === id);

/**
 * Whether hydration is adopting the reveal's root from server HTML, rather than the client building
 * it. Effect UI marks each instance's nodes in server HTML with comments, an open one being `[` and
 * the instance's path, and removes them once hydration ends. A child instance's own markers are gone
 * by the time its mounts run, but its ancestors' are still in place, so an open marker before the
 * root or one of its ancestors means the root came from the server. Effect UI tells neither a mount
 * nor `init` that it hydrates, so this reads the markers; markup without them reads as a client
 * mount, which holds the first skeleton as before.
 *
 * @param root - The reveal's root.
 * @returns Whether the root is a server node being adopted.
 */
const adoptedFromServer = (root: HTMLElement): boolean => {
  for (let element: Element | null = root; element !== null; element = element.parentElement) {
    for (let node = element.previousSibling; node !== null; node = node.previousSibling) {
      if (node.nodeType === node.COMMENT_NODE && (node.textContent ?? "").startsWith("[/")) return true;
    }
  }
  return false;
};

/**
 * The reveal's motion, as React Fuse's `SkeletonReveal` runs it from its effects: the first
 * client skeleton's hold, each pane swap through core's `RevealMotion`, the input that lands content
 * at once, and the report once content that replaced a skeleton has settled.
 */
const TrackReveal = Mount.makeStream(
  "Fuse.SkeletonReveal.Track",
  { args: TrackRevealArgs },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (node: unknown, args, changes) =>
    Stream.callback<PanesMessage>((queue) => {
      if (!isHTMLElement(node)) return Effect.void;
      const root = node;
      const send = (message: PanesMessage): void => {
        Queue.offerUnsafe(queue, message);
      };
      let current: TrackRevealArgs = args;
      /** The content pane the reveal last reported, so each reveal reports once and only once. */
      let reportedId: number | null = null;
      /** The content pane whose reveal has come in and reports once no leaving pane is left. */
      let dueReport: number | null = null;
      let skeletonSince = 0;
      let lastInput = Number.NEGATIVE_INFINITY;
      const reportWhenSettled = (): void => {
        const due = dueReport;
        if (due === null || current.leaving > 0 || motion.easing) return;
        dueReport = null;
        if (due !== current.id || reportedId === due) return;
        reportedId = due;
        send(PanesMessage.Revealed());
      };
      // A height ease that ends may be the last thing a due reveal waits on.
      const motion = new RevealMotion(() => reportWhenSettled());

      // Input while a skeleton is up shows the content at once, so a user mid-gesture gets it. The
      // reveal listens in its own window, which is a same-origin frame's for a reveal drawn into one.
      let listening: AbortController | null = null;
      const followInput = (): void => {
        if (current.kind !== "skeleton") {
          listening?.abort();
          listening = null;
          return;
        }
        if (listening !== null) return;
        listening = new AbortController();
        const note = (): void => {
          lastInput = performance.now();
        };
        const options = { passive: true, capture: true, signal: listening.signal } as const;
        const view = windowOf(root);
        for (const type of ["wheel", "touchmove", "keydown"] as const)
          view.addEventListener(type, note, options);
      };

      const track = (): void => {
        const pane = paneIn(root, current.id);
        if (pane !== undefined) motion.track(pane, root);
      };

      const swap = (previous: TrackRevealArgs, next: TrackRevealArgs): void => {
        send(
          PanesMessage.Swapped({
            current: { id: next.id, kind: next.kind, overSkeleton: next.overSkeleton, refetch: next.refetch },
          })
        );
        const incoming = paneIn(root, next.id);
        const leaving = paneIn(root, previous.id);
        if (incoming === undefined || leaving === undefined) return;
        const now = performance.now();
        const shownMs = now - skeletonSince;
        if (next.kind === "skeleton") skeletonSince = now;
        const reducedMotion = windowOf(root).matchMedia("(prefers-reduced-motion: reduce)").matches;
        const progress = motion.swap({
          root,
          mode: next.reveal,
          reducedMotion,
          incoming: { element: incoming, kind: next.kind },
          leaving: { element: leaving, kind: previous.kind },
          history: {
            shownMs,
            recentInput: now - lastInput < INPUT_WINDOW_MS,
            refetch: previous.kind === "skeleton" && previous.refetch,
          },
        });
        // A label labels whatever element first holds its `for` id, so a leaving copy of a label
        // would also name the incoming content's control. The leaving pane never returns.
        for (const copy of leaving.querySelectorAll("label[for]")) copy.removeAttribute("for");
        void progress.entered.then((outcome) => {
          // Only a reveal that ran to its end and is still the pane on screen has come in.
          if (!next.overSkeleton || outcome !== "completed" || motion.disposed) return;
          if (current.id !== next.id) return;
          dueReport = next.id;
          reportWhenSettled();
        });
        void progress.exited.then(() => {
          if (!motion.disposed) send(PanesMessage.Exited({ id: previous.id }));
        });
      };

      const onChange = (next: TrackRevealArgs): void => {
        const previous = current;
        current = next;
        if (next.id > previous.id) swap(previous, next);
        track();
        followInput();
        reportWhenSettled();
      };

      return Effect.acquireRelease(
        Effect.sync(() => {
          // The reveal's first pane: a skeleton the server rendered is already on screen, and counts
          // as shown long enough; one the client mounts is held back under `smart`.
          if (current.kind === "skeleton") {
            const served = adoptedFromServer(root);
            skeletonSince = served ? Number.NEGATIVE_INFINITY : performance.now();
            const skeleton = paneIn(root, current.id);
            if (skeleton !== undefined && !served) motion.holdFirstSkeleton(skeleton, current.reveal);
          }
          track();
          followInput();
        }).pipe(
          Effect.tap(() =>
            Effect.forkScoped(Stream.runForEach(changes, (next) => Effect.sync(() => onChange(next))))
          )
        ),
        () =>
          Effect.sync(() => {
            // Unmounting stops every animation the owner started, so nothing settles into a report.
            motion.dispose();
            listening?.abort();
          })
      );
    })
);

/**
 * Records a pane's id, so the root finds the pane. It runs before the host commits, so the root's
 * own mount, which runs after the commit that draws a pane, finds it.
 */
const MarkPane = Mount.make(
  "Fuse.SkeletonReveal.MarkPane",
  { args: { id: Schema.Finite }, beforeCommit: true },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (node: unknown, { id }) => {
    if (isHTMLElement(node)) paneIds.set(node, id);
    return Effect.succeed(Component.noop);
  }
);

/**
 * Follows a skeleton pane's ghost from the pane's bones layer: draws the bones once the pane is in
 * the page, and again whenever the ghost changes, measuring a change to the ghost's DOM before the
 * browser paints it. The ghost is the layer's sibling, as a reveal in the content draws a ghost and
 * a bones layer of its own inside the ghost.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
const TrackSkeletonPane = Mount.make("Fuse.SkeletonReveal.TrackPane", {}, (layer: unknown) => {
  if (!isHTMLElement(layer)) return Effect.succeed(Component.noop);
  const skeleton = layer.parentElement;
  const ghost = skeleton?.querySelector<HTMLElement>(`:scope > [${GHOST_ATTRIBUTE}]`) ?? null;
  if (skeleton === null || ghost === null) return Effect.succeed(Component.noop);
  const pane = { skeleton, ghost, layer };
  return Effect.acquireRelease(
    Effect.sync(() => {
      measurePane(pane);
      return watchPane(pane, { measureMutationsAtOnce: true });
    }),
    (watch) => Effect.sync(watch.stop)
  ).pipe(Effect.as(Component.noop));
});

const ExcludeArgs = { id: Schema.Finite, isolate: Schema.Boolean, leaving: Schema.Boolean };
type ExcludeArgs = Schema.Struct<typeof ExcludeArgs>["Type"];

/**
 * Keeps a leaving pane's controls out of every form and its labels off every control, from now
 * until the pane goes. The view redraws a leaving pane from the latest content, which can insert a
 * control or write a control's `form` or a label's `for` again, and an `inert` control still
 * belongs to its form. So one observer on the fieldset detaches the listed controls, moves the
 * radios back into their private forms and removes `for` again after each such change. It writes
 * only what differs, so its own writes end the round.
 *
 * @param fieldset - The leaving pane's fieldset.
 * @param isolation - The pane's radio isolation, already started.
 * @returns What stops the observer.
 */
const excludeWhileLeaving = (fieldset: HTMLFieldSetElement, isolation: RadioIsolation): (() => void) => {
  const exclude = (): void => {
    detachListedControls(fieldset);
    isolation.reclaim();
    // A label labels whatever element first holds its `for` id, so a leaving label would also name
    // the control of the content on screen.
    for (const label of fieldset.querySelectorAll("label[for]")) label.removeAttribute("for");
  };
  exclude();
  const observer = new (windowOf(fieldset).MutationObserver)(exclude);
  observer.observe(fieldset, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["form", "for"],
  });
  return () => observer.disconnect();
};

/**
 * Keeps a content pane that is about to leave out of its forms. Asked to `isolate`, it moves the
 * pane's radios into groups of their own and reports `Isolated`, and puts them back and reports
 * `Restored` if the pane stays after all. Once the pane is `leaving`, every listed control but its
 * radios gets `form=""`, its radios stay apart and its labels lose `for`, through
 * `excludeWhileLeaving`, until the pane goes.
 */
const ExcludeLeaving = Mount.makeStream(
  "Fuse.SkeletonReveal.ExcludeLeaving",
  { args: ExcludeArgs },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (node: unknown, args, changes) =>
    Stream.callback<PanesMessage>((queue) => {
      if (!isHTMLElementNamed(node, "fieldset")) return Effect.void;
      const fieldset = node;
      const isolation = new RadioIsolation();
      let isolated = false;
      let stopExcluding: (() => void) | null = null;
      const follow = ({ id, isolate, leaving }: ExcludeArgs): void => {
        if ((isolate || leaving) && !isolated) {
          isolated = true;
          isolation.start(fieldset);
          Queue.offerUnsafe(queue, PanesMessage.Isolated({ id }));
        } else if (!isolate && !leaving && isolated) {
          isolated = false;
          isolation.restore();
          Queue.offerUnsafe(queue, PanesMessage.Restored({ id }));
        }
        if (leaving && stopExcluding === null) stopExcluding = excludeWhileLeaving(fieldset, isolation);
      };
      return Effect.acquireRelease(
        Effect.sync(() => follow(args)),
        () =>
          Effect.sync(() => {
            stopExcluding?.();
            isolation.release();
          })
      ).pipe(
        Effect.tap(() =>
          Effect.forkScoped(Stream.runForEach(changes, (next) => Effect.sync(() => follow(next))))
        )
      );
    })
);

/**
 * The content each pane drew at its last render as the pane on screen. A pane on its way out, or
 * content about to leave, draws this again instead of the latest content, as React Fuse's leaving
 * pane keeps the element it last drew. The renderer then finds nothing to change in it, so it never
 * writes a `form` or inserts a control there that could join a live radio group. A pane object
 * lives in the model from the render that draws it until it leaves.
 */
const heldContent = new WeakMap<Pane, unknown>();

/**
 * The content a pane draws: the latest while it is the pane on screen and not about to leave, which
 * it keeps for later, else what it kept.
 *
 * @param pane - The pane in the model.
 * @param held - Whether the pane leaves or is about to.
 * @param content - The latest content.
 * @returns The content to draw.
 */
const holdContent = <C>(pane: Pane, held: boolean, content: C): C => {
  if (!held || !heldContent.has(pane)) {
    heldContent.set(pane, content);
    return content;
  }
  // SAFETY: one reveal's panes are drawn by one `SkeletonReveal` call, whose content type is fixed,
  // and the entry for `pane` was stored by that call from the same type.
  const kept = heldContent.get(pane) as C;
  return kept;
};

/** How many ghosts have guarded their radios, which numbers the next one's private names. */
let ghostGuards = 0;

/** The start of every ghost's private radio names. */
const GHOST_NAME = "fuse-skeleton-reveal-ghost-";

/**
 * Keeps a skeleton's ghost's native radios out of every live radio group while the ghost is drawn.
 * The ghost redraws from the latest content, so the renderer can point a checked copy at a live
 * form, or rename it, and either write alone would put it in a live group and uncheck the radio
 * there. So each radio takes a private form, through core's `RadioIsolation`, and a private name
 * made from its own, and one observer restores both after each write. Radios that shared a group
 * still share one. A radio that another reveal's ghost in the content already renamed keeps that
 * name, so two guards never rename one radio back and forth. The observer runs after a radio
 * connects, so it cannot stop a checked copy unchecking a live radio as it goes in. A ghost after
 * the reveal's first pane sits in a private form for that, and `skeleton.ts` records the two cases
 * left.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
const GuardGhostRadios = Mount.make("Fuse.SkeletonReveal.GuardGhostRadios", {}, (node: unknown) => {
  if (!isHTMLElementNamed(node, "fieldset")) return Effect.succeed(Component.noop);
  const fieldset = node;
  ghostGuards += 1;
  const prefix = `${GHOST_NAME}${String(ghostGuards)}:`;
  const isolation = new RadioIsolation();
  const rename = (): void => {
    for (const radio of fieldset.querySelectorAll<HTMLInputElement>('input[type="radio"]')) {
      if (!radio.name.startsWith(GHOST_NAME)) radio.name = `${prefix}${radio.name}`;
    }
    isolation.reclaim();
  };
  return Effect.acquireRelease(
    Effect.sync(() => {
      isolation.start(fieldset);
      rename();
      const observer = new (windowOf(fieldset).MutationObserver)(rename);
      observer.observe(fieldset, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["name", "form"],
      });
      return observer;
    }),
    (observer) =>
      Effect.sync(() => {
        observer.disconnect();
        isolation.release();
      })
  ).pipe(Effect.as(Component.noop));
});

/** One pane the reveal draws, in order: the current pane, then the newest leaving pane first. */
export type DrawnPane = {
  readonly id: number;
  readonly kind: "skeleton" | "content";
  readonly leaving: boolean;
  /** Whether a content pane on screen is about to leave, and keeps its radios apart. */
  readonly isolating: boolean;
};

/**
 * The reveal's panes as a headless component, as the kit draws its own: the model holds the pane
 * on screen and the panes on their way out, and the mounts run the motion and report the reveal.
 */
export const SkeletonRevealPanes = Html.component({
  name: "FuseSkeletonReveal",
  props: PanesProps,
  model: PanesModel,
  message: PanesMessage,
  events: SkeletonRevealEvents,
}).make({
  init: ({ props }) => ({ current: paneFor(props, 0, null), exiting: [], isolated: null }),
  update: {
    Swapped: ($, { current }) =>
      current.id <= $.model.current.id
        ? $.model
        : $.evolve({ current, exiting: (exiting) => [...exiting, $.model.current] }),
    Exited: ($, { id }) => $.evolve({ exiting: (exiting) => exiting.filter((pane) => pane.id !== id) }),
    Isolated: ($, { id }) => $.evolve({ isolated: () => id }),
    Restored: ($, { id }) => $.evolve({ isolated: (isolated) => (isolated === id ? null : isolated) }),
    Revealed: ($) => $.emit(SkeletonRevealEvents.Revealed()),
  },
  parts: (p, model) => {
    const { current, exiting, isolating } = panesOf(model, p.props);
    // Busy from the render the props ask for a skeleton, while the content readies to leave.
    const loading = p.props.loading;
    const root = p.part("div", (b) =>
      b.attrs({ "data-slot": "skeleton-reveal", "aria-busy": loading ? "true" : "false" }).onMount(
        TrackReveal({
          id: current.id,
          kind: current.kind,
          overSkeleton: current.overSkeleton,
          refetch: current.refetch,
          leaving: exiting.length,
          reveal: p.props.reveal ?? "smart",
        })
      )
    );
    const pane = p.part("div", (b, id: number) => b.onMount(MarkPane({ id })));
    const bones = p.part("div", (b) => b.onMount(TrackSkeletonPane()));
    const fieldset = p.part("fieldset", (b, pane: DrawnPane) =>
      b.onMount(ExcludeLeaving({ id: pane.id, isolate: pane.isolating, leaving: pane.leaving }))
    );
    const ghostFieldset = p.part("fieldset", (b) => b.onMount(GuardGhostRadios()));
    const sources = new Map([current, ...exiting].map((pane) => [pane.id, pane]));
    const panes: ReadonlyArray<DrawnPane> = [
      { id: current.id, kind: current.kind, leaving: false, isolating: isolating === current.id },
      ...exiting
        .toReversed()
        .map((pane) => ({ id: pane.id, kind: pane.kind, leaving: true, isolating: false })),
    ];
    return {
      loading,
      /** Whether a pane is on its way out. */
      swapping: exiting.length > 0,
      panes,
      root: <Msg, R = never>(element: TagBuilder<Msg, R, "div">): TagBuilder<Msg, R, "div"> => root(element),
      /** A pane, either kind, which the root finds by its id. */
      pane: <Msg, R = never>(
        element: TagBuilder<Msg, R, "div">,
        drawn: DrawnPane
      ): TagBuilder<Msg, R, "div"> => pane(element, drawn.id),
      /** A skeleton pane's bones layer, after its ghost, which draws the ghost's bones. */
      bones: <Msg, R = never>(element: TagBuilder<Msg, R, "div">): TagBuilder<Msg, R, "div"> =>
        bones(element),
      contentFieldset: <Msg, R = never>(
        element: TagBuilder<Msg, R, "fieldset">,
        pane: DrawnPane
      ): TagBuilder<Msg, R, "fieldset"> => fieldset(element, pane),
      /** A skeleton pane's fieldset, which keeps the ghost's radios out of live groups. */
      ghostFieldset: <Msg, R = never>(
        element: TagBuilder<Msg, R, "fieldset">
      ): TagBuilder<Msg, R, "fieldset"> => ghostFieldset(element),
      /**
       * The content a pane draws: `content` while the pane is on screen and stays, else what the
       * pane drew at its last such render.
       */
      held: <C>(pane: DrawnPane, content: C): C => {
        const source = sources.get(pane.id);
        return source === undefined ? content : holdContent(source, pane.leaving || pane.isolating, content);
      },
    };
  },
});
