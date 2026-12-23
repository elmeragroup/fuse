// The reader under `TourPopup`: it reads the `Tour` above it, draws the kit's `Popover` anchored to
// the shown step's element, and sends the `Tour` what the popup's controls ask for. `tour.ts` draws
// Fuse's parts on it with the consumer's `h`.
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import { DialogModal, Popover as KitPopover } from "effect/ui/kit";
import * as Positioning from "effect/ui/kit/Positioning";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";
import type * as View from "effect/ui/View";

import { overlayPositionerClass } from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import type { TourDefinitionStep } from "@elmeragroup/fuse-core/components/tour/tour-definition";
import { tourStepKey } from "@elmeragroup/fuse-core/components/tour/tour-definition";
import {
  CENTER_COLLISION_AVOIDANCE,
  NO_ROOM_COLLISION_AVOIDANCE,
} from "@elmeragroup/fuse-core/components/tour/tour-popup";
import { keepTourFocusInView } from "@elmeragroup/fuse-core/dom/tour/tour-focus";
import { followTourElement } from "@elmeragroup/fuse-core/dom/tour/tour-frame";
import { glideTourPopup } from "@elmeragroup/fuse-core/dom/tour/tour-glide";
import { followTourHighlight } from "@elmeragroup/fuse-core/dom/tour/tour-highlight";
import { ownsArrowKeys } from "@elmeragroup/fuse-core/dom/tour/tour-keys";
import { watchTourRoom } from "@elmeragroup/fuse-core/dom/tour/tour-room";
import { isTourTargetVisible, queryTourStepElement } from "@elmeragroup/fuse-core/dom/tour/tour-target-dom";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { LocaleProvider, SupportedLocaleSchema } from "../locale-provider";
import { excludedPortal, OverlayExclusion } from "./overlay-exclusion";
import { Positioner } from "./positioner";
import type { PositionerSettings } from "./positioner";
import { styled } from "./styled";
import { treeOf } from "./tab-stops";
import {
  identifyTourTarget,
  REDUCED_MOTION,
  replaceTourTarget,
  requestTour,
  Tour,
  TourRequest,
  tourReaderReport,
} from "./tour-owner";
import type { TourShared } from "./tour-owner";
import { TourDefinitionSchema, TourShownStepSchema } from "./tour-schema";
import { MarkTourTree } from "./tour-tree";

/** The gap between the step's element and the popup that React Fuse's `Tour.Popup` defaults to. */
const SIDE_OFFSET = 12;

type KitPopoverParts = Component.Headless.Parts<typeof KitPopover>;

/**
 * What the popup's reader hands `TourPopup`: the step, the kit popover's parts, and the parts the
 * reader decorates with its own messages and mounts. Named, so the published types name the kit's
 * parts instead of spelling out its internal ones.
 */
export type TourPopupReaderParts = {
  /** The step on screen, or the last one while the popup closes; `null` before any. */
  readonly step: typeof TourShownStepSchema.Type | null;
  readonly open: boolean;
  readonly showsDone: boolean;
  /** The step's words from the tour's definition, or `null`. */
  readonly words: TourDefinitionStep | null;
  readonly locale: SupportedLocale | undefined;
  /** The spotlight's padding, or `null` without one. */
  readonly spotlight: number | null;
  /** The ring's padding, or `null` without one or on a centered step. */
  readonly ring: number | null;
  /** The anchor a centered step points at, drawn inside the portal. */
  readonly center: View.Part<"div", []>;
  /** A box that follows the step's element, grown by the padding it takes. */
  readonly highlight: View.Part<"div", [padding: number]>;
  /** Whether the step has an element to outline. */
  readonly outlined: boolean;
  readonly portal: KitPopoverParts["portal"];
  readonly backdrop: KitPopoverParts["backdrop"];
  readonly positioner: KitPopoverParts["positioner"];
  readonly popup: KitPopoverParts["popup"];
  readonly title: KitPopoverParts["title"];
  readonly description: KitPopoverParts["description"];
  readonly close: KitPopoverParts["close"];
  readonly initialFocus: KitPopoverParts["initialFocus"];
  readonly finalFocus: KitPopoverParts["finalFocus"];
  readonly next: View.Part<"button", []>;
  readonly prev: View.Part<"button", []>;
  readonly skip: View.Part<"button", []>;
};

/** How the popup's positioner is drawn: inside the kit's portal, rounded, and guarded in a label. */
const POSITIONER: PositionerSettings = { popoverBox: false, labelGuard: true };

/**
 * The point a centered step anchors to, in the upper middle of the viewport, where React Fuse's
 * centered anchor is. It is fixed, so it follows the viewport as it resizes.
 */
const CENTER_ANCHOR = "position:fixed;left:50%;top:30%;width:0;height:0;pointer-events:none";

const Highlight = Schema.Struct({ padding: Schema.optional(Schema.Finite) });

/**
 * The props of a `TourPopup`: the tour it shows, the kit popover's focus and modal options, the
 * placement, the spotlight and ring, and the locale of its strings.
 */
export const TourPopupProps = Schema.Struct({
  tour: TourDefinitionSchema,
  modal: Schema.optional(DialogModal),
  initialFocus: Schema.optional(Schema.Boolean),
  finalFocus: Schema.optional(Schema.Boolean),
  side: Schema.optional(Positioning.Side),
  align: Schema.optional(Positioning.Align),
  sideOffset: Schema.optional(Schema.Finite),
  alignOffset: Schema.optional(Schema.Finite),
  collisionPadding: Schema.optional(Positioning.CollisionPadding),
  /**
   * How the popup avoids the viewport edge, whether it flips or shifts on each axis.
   * By default, a centered step shifts on both axes, and a step whose element leaves the popup room
   * on no side takes `side: "shift"`, so the popup overlaps the element and stays on screen. Passing
   * it turns both defaults off.
   */
  collisionAvoidance: Schema.optional(Positioning.CollisionAvoidance),
  /**
   * Dims the page around the step's element, leaving a lit hole `padding` pixels around it, 8 when
   * left out. The backdrop takes every press outside the popup, the hole included, and such a press
   * ends the run with no status. Pair it with `modal: "trap-focus"` and draw `close` in the popup,
   * which the kit needs to hold focus there.
   */
  spotlight: Schema.optional(Highlight),
  /**
   * Outlines the step's element `padding` pixels around it, 4 when left out, while the page stays
   * usable. A centered step shows no ring.
   */
  ring: Schema.optional(Highlight),
  locale: Schema.optional(SupportedLocaleSchema),
});

/** The props of a `TourPopup`. */
export type TourPopupProps = typeof TourPopupProps.Type;

const Direction = Schema.Literals(["forward", "backward"]);

const TourPopupMessage = UiSchema.TaggedEnum({
  ChangedSession: {},
  FailedPart: { cause: Schema.Defect() },
  RequestedClose: { reason: Schema.String },
  Pressed: { control: Schema.Literals(["next", "prev", "skip"]) },
  PressedArrow: { direction: Direction },
  MeasuredRoom: { step: Schema.String, hasRoom: Schema.Boolean },
  ReplacedTarget: { step: Schema.String, targetId: Schema.String },
  HeldAnchor: { anchor: Schema.String, box: Schema.NullOr(Positioning.Rect) },
});

type TourPopupMessage = typeof TourPopupMessage.Type;

/** What the popup measures its room with, or `null` while the step's placement is fixed. */
const RoomArgs = Schema.NullOr(
  Schema.Struct({
    /** The `id` of the step's element. */
    target: Schema.String,
    sideOffset: Schema.Finite,
    collisionPadding: Schema.optional(Positioning.CollisionPadding),
  })
);

const sameRoom = (a: typeof RoomArgs.Type, b: typeof RoomArgs.Type): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

// The popup's own behavior, in one mount since an element takes one per layer. The Arrow keys move
// between steps while focus is in the popup and not in a field that keeps them, and the forward key
// does nothing where the popup shows Done. When the step changes while the popup stays open, the
// popup glides to the next step's element. The mount reads the popup's box before the commit that
// moves the anchor, so the glide starts from where the popup was. Each step opens scrolled to its
// top. Core's `keepTourFocusInView` keeps keyboard focus in view until the step changes, the popup
// unmounts or the user scrolls the popup. Core's `watchTourRoom` reports whether the step's element
// leaves the popup room on any side, while `room` names the element. While `anchor`, the popup's
// element, is off the page or hidden, the popup holds its last box, since the kit's `Positioning`
// places a popup whose anchor has no box in the viewport's corner. Meanwhile it looks for a visible
// element the page put in its place. `Positioning` watches the element it found when its anchor last
// changed, so a new element with the same `id` is held for a frame too, and the anchor changes back
// to the `id` after it.
const PopupBehavior = Mount.makeStream(
  "FuseTourPopup",
  {
    args: {
      showsDone: Schema.Boolean,
      step: Schema.String,
      room: RoomArgs,
      anchor: Schema.NullOr(Schema.String),
    },
    beforeCommit: true,
  },
  (node: HTMLElement, args, changes) =>
    Stream.callback<TourPopupMessage>((queue) => {
      let current = args;
      let stopGlide: (() => void) | undefined;
      let stopKeeping = args.step === "" ? undefined : keepTourFocusInView(node);
      let stopRoom: (() => void) | undefined;
      const watchRoom = (next: typeof args): void => {
        stopRoom?.();
        stopRoom = undefined;
        const { room, step } = next;
        if (room === null) return;
        stopRoom = watchTourRoom(
          node,
          () => treeOf(node).getElementById(room.target),
          { gap: () => room.sideOffset, padding: () => room.collisionPadding },
          (hasRoom) => {
            Queue.offerUnsafe(queue, TourPopupMessage.MeasuredRoom({ step, hasRoom }));
          }
        );
      };
      watchRoom(args);
      let stopHolding: (() => void) | undefined;
      const findReplacement = (anchor: string): void => {
        const { step } = current;
        const found = step === "" ? null : queryTourStepElement(step, treeOf(node));
        if (found === null || !isTourTargetVisible(found)) return;
        const targetId = identifyTourTarget(found, step);
        if (targetId !== anchor) {
          Queue.offerUnsafe(queue, TourPopupMessage.ReplacedTarget({ step, targetId }));
        }
      };
      const holdAnchor = (anchor: string | null): void => {
        stopHolding?.();
        stopHolding = undefined;
        if (anchor === null) return;
        const anchored = () => treeOf(node).getElementById(anchor);
        let last: DOMRect | null = null;
        let watched = anchored();
        // Unset at first, so the first frame clears a box held from before the popup closed.
        let held: boolean | undefined;
        stopHolding = followTourElement(anchored, (box) => {
          last = box ?? last;
          if (box === null) findReplacement(anchor);
          // Remove `watched` and `swapped` when `Positioning` looks its anchor up again after the
          // element leaves. See #1724.
          const element = anchored();
          const swapped = element !== watched;
          watched = element;
          const holds = (box === null || swapped) && last !== null;
          if (holds === held) return;
          held = holds;
          Queue.offerUnsafe(queue, TourPopupMessage.HeldAnchor({ anchor, box: holds ? last : null }));
        });
      };
      holdAnchor(args.anchor);
      const onKeyDown = (event: KeyboardEvent): void => {
        if (
          event.defaultPrevented ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          ownsArrowKeys(event.target)
        ) {
          return;
        }
        const rtl = getComputedStyle(node).direction === "rtl";
        const forward = rtl ? "ArrowLeft" : "ArrowRight";
        const backward = rtl ? "ArrowRight" : "ArrowLeft";
        if (event.key === forward && !current.showsDone) {
          event.preventDefault();
          Queue.offerUnsafe(queue, TourPopupMessage.PressedArrow({ direction: "forward" }));
        } else if (event.key === backward) {
          event.preventDefault();
          Queue.offerUnsafe(queue, TourPopupMessage.PressedArrow({ direction: "backward" }));
        }
      };
      const follow = (next: typeof args): void => {
        const previous = current.step;
        if (previous !== next.step || !sameRoom(current.room, next.room)) watchRoom(next);
        if (current.anchor !== next.anchor) holdAnchor(next.anchor);
        current = next;
        if (previous === next.step) return;
        stopKeeping?.();
        stopKeeping = undefined;
        if (next.step === "") return;
        // Each step opens at its top. A tour restarted while the popup fades out reuses the popup,
        // which still holds the last step's scroll.
        node.scrollTop = 0;
        stopKeeping = keepTourFocusInView(node);
        if (previous === "") return;
        stopGlide?.();
        stopGlide = matchMedia(REDUCED_MOTION).matches ? undefined : glideTourPopup(node);
      };
      node.addEventListener("keydown", onKeyDown);
      return Stream.runForEach(changes, (next) => Effect.sync(() => follow(next))).pipe(
        Effect.ensuring(
          Effect.sync(() => {
            node.removeEventListener("keydown", onKeyDown);
            stopKeeping?.();
            stopRoom?.();
            stopHolding?.();
            stopGlide?.();
          })
        ),
        Effect.forkScoped
      );
    })
);

// Follows the step's element with a highlight box: the spotlight's lit hole or the ring. The element
// is in the highlight's own tree, where the kit's `Positioning` finds the popup's anchor. A page that
// replaces the element with another of the same `id` moves the highlight to the new one, as the
// popup's anchor moves.
const FollowHighlight = Mount.make(
  "FuseTourHighlight",
  { args: { target: Schema.NullOr(Schema.String), padding: Schema.Finite } },
  (node: HTMLElement, _args, changes) => {
    let stop: (() => void) | undefined;
    let followed: string | null = null;
    let padded = 0;
    let element: HTMLElement | null = null;
    const follow = (target: string | null, padding: number) => {
      stop?.();
      followed = target;
      padded = padding;
      element = target === null ? null : treeOf(node).getElementById(target);
      stop = followTourHighlight(node, element, padding);
    };
    // An element that left the page with no other in its place keeps its last box while the
    // highlight fades.
    const rebind = () => {
      if (followed === null) return;
      const next = treeOf(node).getElementById(followed);
      if (next !== null && next !== element) follow(followed, padded);
    };
    const replaced = new MutationObserver(rebind);
    replaced.observe(treeOf(node), {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["id"],
    });
    return Stream.runForEach(changes, ({ target, padding }) =>
      Effect.sync(() => follow(target, padding))
    ).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          replaced.disconnect();
          stop?.();
        })
      ),
      Effect.as(Component.noop)
    );
  }
);

/**
 * The reader `TourPopup` draws: the shown step, or the last one while the popup closes, and the kit
 * popover around it.
 */
export const TourPopupReader = Html.component({
  name: "FuseTourPopup",
  props: TourPopupProps,
  model: Schema.Struct({
    last: Schema.NullOr(TourShownStepSchema),
    /**
     * The `id` of `last`'s element, `null` for a centered step, kept beside the step so a closing
     * popup stays at it after another tour's step takes the shared target.
     */
    anchor: Schema.NullOr(Schema.String),
    /**
     * The last box of `anchor`'s element, while that element is off the page or hidden. Also the box
     * of a new element with the same `id`, for the frame after the page swaps it in.
     */
    held: Schema.NullOr(Positioning.Rect),
    failed: Schema.Boolean,
    failures: Schema.Finite,
    /**
     * Whether the shown step's element leaves the popup room on any side. The closing popup keeps
     * the last answer, so it fades where it was.
     */
    hasRoom: Schema.Boolean,
  }),
  message: TourPopupMessage,
  reads: {
    tour: {
      provider: Tour,
      report: (_model, props, id) => tourReaderReport(props.tour, id),
      onChange: () => TourPopupMessage.ChangedSession(),
    },
    locale: { provider: LocaleProvider, optional: true },
    // Inside a SkeletonReveal's ghost or leaving content the popup draws no portal, as Popover.
    exclusion: { provider: OverlayExclusion, optional: true },
  },
  restore: false,
}).make({
  init: () => ({ last: null, anchor: null, held: null, failed: false, failures: 0, hasRoom: true }),
  update: {
    // The parts keep showing the last step while the popup closes. A step that shows after a part
    // failed draws the popup afresh under a new key.
    ChangedSession: ($) => {
      const { session, target } = $.reads.tour;
      const shown = session.shown;
      if (shown?.tourId !== $.props.tour.id) return $.model;
      const anchor = targetOf(shown, target);
      if (shown === $.model.last && anchor === $.model.anchor) return $.model;
      const held = anchor === $.model.anchor ? $.model.held : null;
      return $.model.failed
        ? $.evolve({ last: shown, anchor, held, failed: false, failures: (count) => count + 1 })
        : $.evolve({ last: shown, anchor, held });
    },
    // A part that throws fails the kit popover's child, which stays blank until its key changes. The
    // run ends as `error`, and the popup draws nothing until another step shows, as React Fuse's
    // boundary does, so a part that throws on every draw cannot loop.
    FailedPart: ($, { cause }) =>
      $.model.failed
        ? $.model
        : $.evolve({ failed: true }).send(Tour, requestTour(TourRequest.Fail({ tour: $.props.tour, cause }))),
    RequestedClose: ($, { reason }) => {
      const { tour } = $.props;
      // Under a spotlight the backdrop takes every press outside the popup, the lit hole included,
      // and the press ends the run without a status. Around a coachmark, a press outside the popup
      // and focus leaving it keep the run going, so the page stays usable.
      if (reason === "escape-key" || reason === "close-press") {
        return $.send(Tour, requestTour(TourRequest.End({ tour, reason })));
      }
      if (reason === "outside-press" && $.props.spotlight !== undefined) {
        return $.send(Tour, requestTour(TourRequest.End({ tour, reason })));
      }
      return $.model;
    },
    Pressed: ($, { control }) => {
      const view = viewOf($.reads.tour.session.shown, $.model.last, $.props.tour.id);
      if (view === null) return $.model;
      const { tour } = $.props;
      const single = view.mode === "step";
      if (control === "next") return $.send(Tour, requestTour(TourRequest.Next({ tour })));
      if (control === "prev") {
        return single || view.index === 0 ? $.model : $.send(Tour, requestTour(TourRequest.Prev({ tour })));
      }
      return single || view.index === view.count - 1
        ? $.model
        : $.send(Tour, requestTour(TourRequest.End({ tour, reason: "skip-press" })));
    },
    // An answer for a step that is no longer shown arrives late and changes nothing.
    MeasuredRoom: ($, { step, hasRoom }) => {
      const shown = $.reads.tour.session.shown;
      const current = shown?.tourId === $.props.tour.id ? tourStepKey(shown.tourId, shown.stepId) : "";
      return step !== current || hasRoom === $.model.hasRoom ? $.model : $.evolve({ hasRoom });
    },
    ReplacedTarget: ($, { step, targetId }) => $.send(Tour, replaceTourTarget(step, targetId)),
    HeldAnchor: ($, { anchor, box }) => (anchor === $.model.anchor ? $.evolve({ held: box }) : $.model),
    PressedArrow: ($, { direction }) =>
      $.send(
        Tour,
        requestTour(
          direction === "forward"
            ? TourRequest.Next({ tour: $.props.tour })
            : TourRequest.Prev({ tour: $.props.tour })
        )
      ),
  },
  parts: (p, model) => {
    const { tour, spotlight, ring } = p.props;
    const shared = p.reads.tour;
    const shown = shared.session.shown?.tourId === tour.id ? shared.session.shown : null;
    const view = shown ?? model.last;
    // A shown step points where the tour resolved it; a closing one where it pointed when shown.
    const target = shown === null ? (view === null ? null : model.anchor) : targetOf(shown, shared.target);
    const centered = view !== null && (target === null || tour.content[view.stepId]?.placement === "center");
    const centerId = p.id("center");
    const showsDone = view === null || view.mode === "step" || view.index === view.count - 1;
    const stepKey = shown === null ? "" : tourStepKey(shown.tourId, shown.stepId);
    const words = view === null ? null : (tour.content[view.stepId] ?? null);
    const control = (name: "next" | "prev" | "skip", inert: boolean) =>
      p.part("button", (b) =>
        b
          .attrs({ type: "button", "aria-disabled": inert ? "true" : undefined })
          // A press on a visually disabled button keeps focus where it is, as React Fuse's does.
          .on("mousedown", () => undefined, { preventDefault: inert ? "always" : false })
          .on("click", TourPopupMessage.Pressed({ control: name }))
      );
    const sideOffset = p.props.sideOffset ?? SIDE_OFFSET;
    const room =
      p.props.collisionAvoidance === undefined && !centered && target !== null && stepKey !== ""
        ? { target, sideOffset, collisionPadding: p.props.collisionPadding }
        : null;
    // The popup's own behavior: the Arrow keys, the glide between steps, the scroll and the room.
    const popupPart = p.part("div", (b) =>
      b
        .attr("data-placement", centered ? "center" : "target")
        .onMount(PopupBehavior({ showsDone, step: stepKey, room, anchor: centered ? null : target }))
    );
    const highlight = p.part("div", (b, padding: number) =>
      b
        .attrs({ "aria-hidden": "true" })
        .onMount(FollowHighlight({ target: centered ? null : target, padding }))
    );
    const failed = (failure: { readonly cause: unknown }) =>
      TourPopupMessage.FailedPart({ cause: failure.cause });
    return p.child(KitPopover, {
      key: String(model.failures),
      onFailure: failed,
      props: {
        open: shown !== null,
        modal: p.props.modal ?? false,
        initialFocus: p.props.initialFocus,
        finalFocus: p.props.finalFocus,
        side: p.props.side ?? "bottom",
        align: p.props.align ?? "center",
        sideOffset: centered ? 0 : sideOffset,
        alignOffset: p.props.alignOffset ?? 0,
        collisionPadding: p.props.collisionPadding,
        collisionAvoidance:
          p.props.collisionAvoidance ??
          (centered ? CENTER_COLLISION_AVOIDANCE : model.hasRoom ? undefined : NO_ROOM_COLLISION_AVOIDANCE),
        anchor: view === null ? undefined : centered ? centerId : (model.held ?? target ?? undefined),
      },
      onEmit: {
        RequestedOpen: () => undefined,
        RequestedClose: ({ reason }) => TourPopupMessage.RequestedClose({ reason }),
        Settled: () => undefined,
      },
      parts: (popover) =>
        p.child(Positioner, {
          onFailure: failed,
          parts: (adapter): TourPopupReaderParts => {
            const positioner: KitPopoverParts["positioner"] = (element) =>
              popover.positioner(styled(adapter.root(element, POSITIONER), cn(overlayPositionerClass)));
            const popup: KitPopoverParts["popup"] = (element) => popover.popup(popupPart(element));
            return {
              step: view,
              open: shown !== null,
              showsDone,
              words,
              locale: p.props.locale ?? p.reads.locale?.locale,
              spotlight: spotlight === undefined ? null : (spotlight.padding ?? 8),
              ring: ring === undefined || centered ? null : (ring.padding ?? 4),
              center: p.part("div", (b) =>
                b
                  .attrs({ id: centerId, "aria-hidden": "true", style: CENTER_ANCHOR })
                  .onMount(MarkTourTree({ tree: shared.tree }))
              ),
              highlight,
              outlined: target !== null && !centered,
              portal: p.reads.exclusion?.excluded === true ? excludedPortal : popover.portal,
              backdrop: popover.backdrop,
              positioner,
              popup,
              title: popover.title,
              description: popover.description,
              close: popover.close,
              initialFocus: popover.initialFocus,
              finalFocus: popover.finalFocus,
              next: control("next", false),
              prev: control("prev", view === null || view.mode === "step" || view.index === 0),
              skip: control("skip", showsDone),
            };
          },
        }),
    });
  },
});

/** The `id` of `step`'s element, when `target` is where that step resolved. */
const targetOf = (
  step: typeof TourShownStepSchema.Type | null,
  target: typeof TourShared.Type.target
): string | null =>
  step !== null &&
  target !== null &&
  target.tourId === step.tourId &&
  target.stepId === step.stepId &&
  target.index === step.index
    ? target.id
    : null;

const viewOf = (
  shown: typeof TourShownStepSchema.Type | null,
  last: typeof TourShownStepSchema.Type | null,
  tourId: string
) => (shown?.tourId === tourId ? shown : last);
