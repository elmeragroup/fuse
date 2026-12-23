// The Carousel's schemas: its props, its model, its messages and its events, and the state the parts
// read from the consumer's page and the rotation. `carousel-core.ts` is the component, and
// `carousel-mounts.ts` holds the DOM work that reports into these messages.
import * as Schema from "effect/Schema";
import * as UiSchema from "effect/ui/UiSchema";

import { clampIndex, edgesOf } from "@elmeragroup/fuse-core/components/carousel/carousel-pages";

import { SupportedLocaleSchema } from "../locale-provider";

/** The axis a carousel's viewport scrolls on. */
export const CarouselOrientation = Schema.Literals(["horizontal", "vertical"]);

/** The axis a carousel's viewport scrolls on. */
export type CarouselOrientation = typeof CarouselOrientation.Type;

/**
 * Why a carousel asks for another page: a scroll of the viewport, a press of Previous, Next or an
 * indicator, or rotation.
 */
export const CarouselIndexReason = Schema.Literals(["scroll", "previous", "next", "indicator", "autoplay"]);

/** Why a carousel asks for another page. */
export type CarouselIndexReason = typeof CarouselIndexReason.Type;

/** Automatic rotation: how long each page shows, in milliseconds. */
export const CarouselAutoplay = Schema.Struct({ delay: Schema.Finite });

/**
 * The carousel's props. The consumer's model holds `index` and stores what `RequestedIndex` asks
 * for. `autoplay` turns rotation on, and `locale` names the dictionary's locale over the nearest
 * `LocaleProvider`'s.
 */
export const CarouselProps = Schema.Struct({
  index: Schema.Finite,
  orientation: Schema.optional(CarouselOrientation),
  autoplay: Schema.optional(CarouselAutoplay),
  locale: Schema.optional(SupportedLocaleSchema),
});

/** The carousel's props. */
export type CarouselProps = typeof CarouselProps.Type;

/**
 * `RequestedIndex` asks for the page in `index`, with the reason. Store it and pass it back as the
 * `index` prop. A carousel whose consumer keeps its old `index` scrolls back to it once the user's
 * scroll ends. A consumer that keeps its page gets the `"autoplay"` request again after every delay.
 */
export const CarouselEvents = UiSchema.TaggedEnum({
  RequestedIndex: { index: Schema.Finite, reason: CarouselIndexReason },
});

/** What a carousel emits. */
export type CarouselEvents = typeof CarouselEvents.Type;

/**
 * What the user chose about rotation: `unread` until the user acts or the carousel reads hover and
 * keyboard focus, `auto` to follow the motion preference, `playing` after a press of the rotation
 * control, and `stopped`. It stays `unread` while `autoplay` is off. React Fuse's rotation keeps the
 * same four.
 */
const RotationChoice = Schema.Literals(["unread", "auto", "playing", "stopped"]);

/** A press or a turn: Previous and Next name no page, an indicator and rotation name theirs. */
const PageChange = Schema.Union([
  Schema.Struct({ reason: Schema.Literals(["previous", "next"]) }),
  Schema.Struct({ reason: Schema.Literals(["indicator", "autoplay"]), index: Schema.Finite }),
]);

/** A press or a turn. */
export type PageChange = typeof PageChange.Type;

/**
 * The page changes waiting for the viewport to measure, in the order they were made. `seq` tells
 * the viewport's mount a new one is waiting.
 */
const PendingChanges = Schema.Struct({ seq: Schema.Finite, asked: Schema.Array(PageChange) });

export const CarouselModel = Schema.Struct({
  /** Whether the viewport has reported a measurement, even one that found no slides. */
  measured: Schema.Boolean,
  pageCount: Schema.Finite,
  slideCount: Schema.Finite,
  /** For each page, the number of the first slide that snaps to it. */
  leading: Schema.Array(Schema.Finite),
  /** How many scrolls have ended, so a carousel whose consumer kept its page applies it again. */
  settled: Schema.Finite,
  choice: RotationChoice,
  /** The presses and turns made since the viewport last resolved them against a fresh measurement. */
  pending: Schema.NullOr(PendingChanges),
  /** How many presses and turns have waited, so each one's `seq` is new. */
  changes: Schema.Finite,
  hovered: Schema.Boolean,
  hidden: Schema.Boolean,
  reduced: Schema.Boolean,
});

export type CarouselModel = typeof CarouselModel.Type;

export const CarouselMessage = UiSchema.TaggedEnum({
  Measured: {
    pageCount: Schema.Finite,
    slideCount: Schema.Finite,
    leading: Schema.Array(Schema.Finite),
  },
  Scrolled: { page: Schema.Finite, pageCount: Schema.Finite },
  Interacted: {},
  Settled: {},
  Resolved: { seq: Schema.Finite, pageCount: Schema.Finite },
  PressedEdge: { step: Schema.Literals([-1, 1]) },
  PressedIndicator: { index: Schema.Finite },
  PressedAutoplay: {},
  Rotated: {},
  ReadRotation: {
    hovered: Schema.Boolean,
    focused: Schema.Boolean,
    hidden: Schema.Boolean,
    reduced: Schema.Boolean,
  },
  LeftRotation: {},
  Hovered: { hovered: Schema.Boolean },
  FocusedByKeyboard: {},
  ChangedVisibility: { hidden: Schema.Boolean },
  ChangedMotion: { reduced: Schema.Boolean },
});

export type CarouselMessage = typeof CarouselMessage.Type;

export const initialModel: CarouselModel = {
  measured: false,
  pageCount: 0,
  slideCount: 0,
  leading: [],
  settled: 0,
  choice: "unread",
  pending: null,
  changes: 0,
  hovered: false,
  hidden: false,
  reduced: false,
};

/** What the parts read: the page, the page count, which way the pages can move, and the rotation. */
export type CarouselState = {
  /** The current page, from 0, clamped to the pages the viewport has. */
  readonly index: number;
  /**
   * How many pages the viewport scrolls through. It is 0 before the first measurement, and while
   * the last measurement found no slides.
   */
  readonly pageCount: number;
  /**
   * Whether a page before the current one exists. It is `false` while the last measurement found no
   * slides.
   */
  readonly canPrevious: boolean;
  /**
   * Whether a page after the current one exists. It is `true` before the first measurement, so a
   * server-rendered Next does not paint disabled and then enable. It is `false` while the last
   * measurement found no slides.
   */
  readonly canNext: boolean;
  /** Whether rotation is on and nothing stopped it. */
  readonly rotating: boolean;
  /** Whether the pages advance now: rotating, not paused by hover and not hidden. */
  readonly running: boolean;
};

/**
 * The state the parts read, from the consumer's page and the model, as React Fuse's Root and its
 * rotation derive it. Reduced motion holds rotation until the user starts it, and hover pauses only
 * rotation the user did not start.
 *
 * @param props - The carousel's props.
 * @param model - The carousel's model.
 * @returns The state.
 */
export const stateOf = (props: CarouselProps, model: CarouselModel): CarouselState => {
  const index = clampIndex(props.index, model.pageCount);
  const rotating =
    props.autoplay !== undefined &&
    (model.choice === "playing" || (model.choice === "auto" && !model.reduced));
  const paused = model.hovered && model.choice !== "playing";
  return {
    index,
    pageCount: model.pageCount,
    ...edgesOf(index, model.pageCount, model.measured),
    rotating,
    running: rotating && !paused && !model.hidden && model.pageCount > 1,
  };
};
