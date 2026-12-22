/**
 * Fuse's Tour for Effect UI: a run of popups that point at parts of a page, one step at a time.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built in the kit's style on the kit's `Popover` and `Positioning`.
 *   The consumer's Model holds the session, React Fuse's Provider store, as a `TourSession`: it
 *   starts it with `initialTourSession(initialRecords)`, passes it to `Tour` as `session`, and
 *   stores what `Changed` hands back. `Tour` is the headless owner: it applies core's transitions,
 *   the ones React Fuse's controller applies, to the session it is given, and runs their effects.
 *   Every rule of a run is core's `tour-session` module, which both renderers call.
 * - Readers: `TourPopup`, `TourTarget`, `TourBeacon` and `TourAutoStart` read the `Tour` above them,
 *   at any depth, and report the tour they name, so the `Tour` knows it, as React Fuse's parts and
 *   hooks register theirs. Outside a `Tour` they do not compile, where React Fuse's render nothing
 *   and warn.
 * - Controls: a component below a `Tour` sends `$.send(Tour, requestTour(TourRequest.Next({ tour })))`
 *   and the rest of React Fuse's `useTour` controls: `Start` (with `mode: "step"` for
 *   `startStep`), `Next`, `Prev`, `End`, `Dismiss` and `CompleteStep`. The view that draws the
 *   `Tour` turns its own button into one with the `trigger` part. Its state is core's selectors over
 *   the session in the consumer's Model: `tourStateOf`, `isTourStepDone` and `tourDoneCount`.
 * - Events: `Changed` carries the next session, `Reported` what React Fuse's `onEvent` gets, and
 *   `Failed` what its `onError` gets, with the source and what was thrown. A failed storage read or
 *   write moves the records to memory and the run goes on, as in React Fuse.
 * - Storage: the `TourStore` reference, `localTourStorage()` unless the app provides one with
 *   `Component.provide`. React Fuse takes it as the Provider's `storage` prop; a storage holds
 *   functions, which props cannot carry.
 *   Each storage keeps one line of writes outside every `Tour`, as React Fuse's Provider keeps its
 *   write chain, so a run the app ends by leaving the tour's page still saves. A write goes out once
 *   the storage has answered the one before it, and a failed write drops those queued behind it.
 *   The line also makes each `Tour`'s read. It knows the storage as the newest read's answer with
 *   the writes landed since, so records cleared on the backend stay cleared, and it hands each
 *   write those records with the change applied last. So two `Tour`s on one storage keep each
 *   other's records, and a `Tour` that mounts while writes are on the way reads them. A `Tour`'s
 *   changes land in the order it made them, also two made in the same millisecond. After a failed
 *   write, a `Tour` mounted since keeps its writes until its own read answers, and drops them if
 *   that read fails, also when it has left the view meanwhile.
 * - Parts: `tour-popup`, `tour-header`, `tour-progress`, `tour-close`, `tour-title`,
 *   `tour-description`, `tour-footer`, `tour-skip`, `tour-prev`, `tour-next`, `tour-backdrop`,
 *   `tour-cutout`, `tour-ring`, `tour-target` and `tour-beacon`, as React Fuse writes them. The
 *   popup's `title`, `description` and `close` keep the kit popover's signatures, and
 *   `closeButton` draws React Fuse's corner close button. The popup is the kit popover's labeled `dialog`, named by its title and described by its
 *   description, with React Fuse's 320px width, 12px `sideOffset`, and `bottom` and `center`
 *   placement. A centered step sits in the upper middle of the viewport. A step whose element
 *   leaves the popup room on no side takes `side: "shift"` unless the consumer passes its own
 *   `collisionAvoidance`, so the popup overlaps the element and stays on screen. Both renderers ask
 *   core's `watchTourRoom`, which reads the element, the viewport and the popup every frame.
 * - Keys: Escape ends the run, unless another layer above takes it, as in React Fuse. The Arrow keys
 *   move between steps while focus is in the popup and not in a field that keeps them, and the
 *   forward key does nothing where the popup shows Done. A right-to-left popup swaps them.
 * - Focus: the popup takes focus as it opens unless `initialFocus` is `false`, and gives it back to
 *   the element focused before it opened when the run ends, unless the user moved it, as the kit's
 *   `Dialog` does. Skip on the last step and Back on the first stay in place with `aria-disabled`,
 *   so focus never lands on a removed button, and a press on them keeps focus where it is.
 * - Dismissal: a press outside a coachmark, and focus leaving it, keep the run going. With
 *   `spotlight`, the backdrop takes every press outside the popup, the lit hole included, and such a
 *   press ends the run as `outside-press` with no status. Pair it with `modal: "trap-focus"`.
 * - Top layer: the kit's portal is a manual popover in the top layer. The spotlight's backdrop and
 *   the ring follow the step's element every frame, through core's `followTourHighlight`, and the
 *   popup glides between steps through core's `glideTourPopup`, unless the user asks for reduced
 *   motion. Each step opens at the popup's top, as does a tour restarted while its popup fades out.
 *   Core's `keepTourFocusInView` scrolls the popup to keep the keyboard-focused control in view
 *   until the step changes or the user scrolls the popup. React Fuse's parts call the same three
 *   functions and reset the scroll on the same changes.
 * - Element that goes away: while the shown step's element is off the page or hidden, the popup, the
 *   lit hole and the ring keep its last box, as in React Fuse. The popup shows for one or two frames
 *   in the viewport's corner first, since the kit places it before its new anchor renders. They move
 *   to a visible element that takes its place in the page, as in React Fuse. The lookup takes the
 *   first element in tree order that names the step, so while a hidden one comes earlier in the page,
 *   they stay where they are.
 * - Failures: a part of the popup that throws ends the run as `error`, and the `Tour` emits `Failed`
 *   with the source `part`. The popup then draws nothing until another step shows, so a part that
 *   throws on every draw cannot loop, as in React Fuse.
 * - Auto start: a `TourAutoStart` tries once while it is drawn, and once more when it is drawn
 *   again, as React Fuse's hook does per mount.
 * - Strings: the labels, the count and the announcement come from core's tour dictionary in the
 *   `locale` prop, else the nearest `LocaleProvider`'s locale, else `en-US`. Close takes its name
 *   from the overlays' shared `close` row.
 *
 * **Decided differences from React Fuse**
 *
 * - A step's words come from the definition's `content`, or from the children the popup's view gives
 *   `title` and `description` for the step it shows. React Fuse also takes them from `Tour.Target`'s
 *   `title` and `description` and from `useTourStep`, through a registry of mounted parts; a kit
 *   reader reports data to its owner, and a view's words are not data.
 * - A step's element is the one whose `data-tour-step` names the step. `TourTarget` writes it, and an
 *   element with no `id` takes `fuse-tour-target-<tourId>.<stepId>`, because the kit's
 *   `Positioning` anchors to an element by `id`. React Fuse finds a `Tour.Target` through its ref and
 *   writes neither. The tour looks in its own tree, the document or shadow root its trigger, its
 *   readers' parts or its open popup are drawn in, as `Positioning` looks in the popup's; with none
 *   of them drawn it looks in the document.
 * - `spotlight` and `ring` are props of `TourPopup`, drawn by its `content`. React Fuse's
 *   `Tour.Spotlight` and `Tour.Ring` are parts that register with the popup; here the popup's
 *   dismissal reads whether a spotlight shows, and a kit part cannot tell its owner it is drawn.
 * - Among auto-started tours due at once with the same `priority`, the one that became due first
 *   starts. React Fuse starts the one whose hook mounted first; a reader's report has no mount order.
 * - Events are tagged messages, `Started`, `Showed`, `Skipped`, `Ended` and `FailedStorage`, where
 *   React Fuse's `onEvent` gets `start`, `show`, `skip`, `end` and `storage-error`. A handler that
 *   throws cannot end the run, and a handler cannot act on the tour while the event is delivered,
 *   since an event is a message.
 * - A refused `Start` emits nothing. React Fuse's `start` returns the refusal; a request is a
 *   message and has no answer. `tourStateOf` tells the consumer whether a tour can start.
 * - When a `TourTarget`, a `TourBeacon` and a plain element name the same step, the first in
 *   document order is the step's element. React Fuse prefers the newest registered part. Two
 *   elements with the same entry and no `id` also take the same `id`.
 * - No development warnings: a reader outside a `Tour` does not compile, and the spotlight's need
 *   for a Close is in `spotlight`'s documentation, where React Fuse warns at run time for both.
 * - Nothing of React's rendering model carries over: no Strict Mode cycles and no per-part re-render
 *   counts. An Effect UI view draws again when its own Model or what it reads changes.
 * - No `container`: the popup stays where the view draws it, in the top layer, and takes its theme
 *   from its own ancestors, as Fuse's Popover for Effect UI does.
 * - `TourAutoStart` draws a hidden `span` that marks the `Tour`'s tree, where React Fuse's
 *   `useAutoStartTour` draws nothing: a reader reports data to its owner, and only a drawn element
 *   can tell the owner which document or shadow root it is in.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import * as Schema from "effect/Schema";
import type * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";
import * as View from "effect/ui/View";

import { buttonVariants } from "@elmeragroup/fuse-core/components/button/button-variants";
import { overlayCloseStrings } from "@elmeragroup/fuse-core/components/overlay/intl/index";
import {
  overlaySpotlightBackdropClass,
  overlaySpotlightTintClass,
} from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import { tourStrings } from "@elmeragroup/fuse-core/components/tour/intl/index";
import { tourStepKey } from "@elmeragroup/fuse-core/components/tour/tour-definition";
import { tourStateOf } from "@elmeragroup/fuse-core/components/tour/tour-session";
import { tourVariants } from "@elmeragroup/fuse-core/components/tour/tour-variants";
import { TOUR_STEP_ATTRIBUTE } from "@elmeragroup/fuse-core/dom/tour/tour-target-dom";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import { DEFAULT_LOCALE } from "./internal/locale-reader";
import { cornerCloseLeaf } from "./internal/overlay-close";
import { styled, withFinished } from "./internal/styled";
import type { TagBuilder } from "./internal/styled";
import { Tour, TourRequest, requestTour, tourReaderReport, tourTargetId } from "./internal/tour-owner";
import { TourPopupReader } from "./internal/tour-popup";
import type { TourPopupProps } from "./internal/tour-popup";
import { TourDefinitionSchema } from "./internal/tour-schema";
import { MarkTourTree } from "./internal/tour-tree";
import { LocaleProvider, SupportedLocaleSchema } from "./locale-provider";

export { Tour, TourEvents, TourProps, TourRequest, TourStore, requestTour } from "./internal/tour-owner";
export { TourPopupProps } from "./internal/tour-popup";
export { TourDefinitionSchema, TourEvent, TourSession } from "./internal/tour-schema";
export { defineTour, tourStepKey } from "@elmeragroup/fuse-core/components/tour/tour-definition";
export { TourError } from "@elmeragroup/fuse-core/components/tour/tour-error";
export {
  TOUR_COOKIE_NAME,
  mergeTourRecords,
  parseTourCookie,
  parseTourRecords,
  serializeTourCookie,
} from "@elmeragroup/fuse-core/components/tour/tour-records";
export {
  initialTourSession,
  isTourStepDone,
  tourDoneCount,
  tourStateOf,
} from "@elmeragroup/fuse-core/components/tour/tour-session";
export {
  TOUR_STORAGE_KEY,
  layeredTourStorage,
  localTourStorage,
  memoryTourStorage,
  remoteTourStorage,
} from "@elmeragroup/fuse-core/dom/tour/tour-storage";
export { TOUR_STEP_ATTRIBUTE } from "@elmeragroup/fuse-core/dom/tour/tour-target-dom";
export type {
  TourDefinition,
  TourDefinitionInput,
  TourDefinitionStep,
  TourStepPlacement,
} from "@elmeragroup/fuse-core/components/tour/tour-definition";
export type { TourErrorSource } from "@elmeragroup/fuse-core/components/tour/tour-error";
export type {
  TourRecord,
  TourRecords,
  TourStatus,
} from "@elmeragroup/fuse-core/components/tour/tour-records";
export type {
  TourEndReason,
  TourOrigin,
  TourRecordChange,
  TourRunMode,
  TourSessionState,
  TourStartRefusal,
  TourState,
} from "@elmeragroup/fuse-core/components/tour/tour-session";
export type {
  LayeredTourStorageOptions,
  LocalTourStorageOptions,
  RemoteTourStorageOptions,
  TourStorage,
} from "@elmeragroup/fuse-core/dom/tour/tour-storage";

const slots = tourVariants();

type RawPopupParts = Component.Headless.Parts<typeof TourPopupReader>;

type StringName = "next" | "back" | "done" | "beacon" | "skip" | "count" | "announcement";

const formatterIn = (locale: string | undefined) => {
  const formatter = new LocalizedStringFormatter(locale ?? DEFAULT_LOCALE, tourStrings);
  return (name: StringName, vars?: { readonly current: number; readonly total: number }) =>
    formatter.format(name, vars);
};

const stepButton = <Msg, R>(
  element: TagBuilder<Msg, R, "button">,
  slot: string,
  variant: "default" | "outline" | "ghost",
  extra?: string
) =>
  styled(
    element.attrs({ "data-size": "sm", "data-skeleton-part": "button" }),
    cn(buttonVariants({ variant, size: "sm" }), extra),
    { "data-slot": slot }
  );

/** What `content` draws around the popup's body. */
export type TourContentOptions = {
  /** Classes for the popup, merged after its recipe, so a conflicting one wins. */
  readonly class?: string | undefined;
};

/**
 * The parts a `TourPopup` gives its `view`: the shown step, the kit popover's parts drawn from
 * Fuse's tour recipe, and Fuse's own parts, each taking the consumer's builder.
 *
 * @template Msg - The message the consumer's view sends.
 */
export type TourPopupParts<Msg> = {
  /** The step on screen, or the last one while the popup closes; `null` before any showed. */
  readonly step: RawPopupParts["step"];
  /** Whether a step of the tour is on screen. */
  readonly open: boolean;
  /** Whether Next reads Done: on the last step, and in a run of one step. */
  readonly showsDone: boolean;
  /** The step's words from the tour's definition, or `null`. */
  readonly words: RawPopupParts["words"];
  /** The kit's portal, the top-layer box around the rest; `undefined` while closed. */
  readonly portal: RawPopupParts["portal"];
  /** The kit's positioner, placed against the step's element and rounded to the device pixel. */
  readonly positioner: RawPopupParts["positioner"];
  /** The kit's popup, with the Arrow keys and the glide between steps. */
  readonly popup: RawPopupParts["popup"];
  /** The kit's `initialFocus` part. */
  readonly initialFocus: RawPopupParts["initialFocus"];
  /** The kit's `finalFocus` part. */
  readonly finalFocus: RawPopupParts["finalFocus"];
  /**
   * The consumer's heading, drawn as the title that names the popup. It shows the step's title
   * unless the builder has children of its own.
   */
  readonly title: RawPopupParts["title"];
  /**
   * The consumer's `h.p`, drawn as the description. It shows the step's description unless the
   * builder has children of its own, and is `hidden` while it has neither.
   */
  readonly description: RawPopupParts["description"];
  /** The consumer's `h.div`, drawn as the top row, for the progress and Close. */
  readonly header: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /** The consumer's `h.div`, drawn as the bottom row, for Skip, Back and Next. */
  readonly footer: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div">;
  /**
   * The consumer's `h.div`, drawn as the run's progress: a dot per step, the count such as "2 of
   * 4", and a polite live region that announces "Step 2 of 4". `undefined` in a run of one step.
   */
  readonly progress: <R = never>(element: TagBuilder<Msg, R, "div">) => TagBuilder<Msg, R, "div"> | undefined;
  /** The consumer's `h.button`, drawn as a close button that ends the run as `close-press`. */
  readonly close: RawPopupParts["close"];
  /**
   * The ghost icon button that ends the run as `close-press`, named by `label` or the locale. It
   * draws the `close` part.
   */
  readonly closeButton: (options?: { readonly label?: string | undefined }) => View.Content<Msg>;
  /** The consumer's `h.button`, drawn as Skip, which turns the tour down for good. */
  readonly skip: <R = never>(
    element: TagBuilder<Msg, R, "button">,
    label?: View.Input<Msg>
  ) => TagBuilder<Msg, R, "button">;
  /** The consumer's `h.button`, drawn as Back. */
  readonly prev: <R = never>(
    element: TagBuilder<Msg, R, "button">,
    label?: View.Input<Msg>
  ) => TagBuilder<Msg, R, "button">;
  /** The consumer's `h.button`, drawn as Next, labeled Done where it ends the run. */
  readonly next: <R = never>(
    element: TagBuilder<Msg, R, "button">,
    label?: View.Input<Msg>
  ) => TagBuilder<Msg, R, "button">;
  /**
   * The portal, the spotlight or ring the props ask for, the positioner and the popup around
   * `body`, or an empty text node while the popup is closed, so a view may return it alone.
   */
  readonly content: <const C extends ReadonlyArray<View.Input<Msg, unknown>>>(
    options: TourContentOptions,
    ...body: C
  ) => View.Content<Msg, View.Requirements<C[number]>>;
};

const popupParts = <Msg>(h: Html.H<Msg>, raw: RawPopupParts): TourPopupParts<Msg> => {
  const format = formatterIn(raw.locale);
  const { step } = raw;
  const close: RawPopupParts["close"] = (element) =>
    raw.close(styled(element, selfFocusRingClass, {}, { defaultSlot: "tour-close" }));
  return {
    step,
    open: raw.open,
    showsDone: raw.showsDone,
    words: raw.words,
    portal: raw.portal,
    positioner: raw.positioner,
    popup: raw.popup,
    initialFocus: raw.initialFocus,
    finalFocus: raw.finalFocus,
    title: (element) =>
      withFinished(raw.title(styled(element, slots.title(), { "data-slot": "tour-title" })), (node) => ({
        append: node.hasChildren || raw.words === null ? [] : [raw.words.title],
      })),
    description: (element) =>
      withFinished(
        raw.description(styled(element, slots.description(), { "data-slot": "tour-description" })),
        (node) => {
          const words = raw.words?.description;
          if (node.hasChildren) return {};
          return words === undefined ? { attrs: { hidden: "" } } : { append: [words] };
        }
      ),
    header: (element) => styled(element, slots.header(), { "data-slot": "tour-header" }),
    footer: (element) => styled(element, slots.footer(), { "data-slot": "tour-footer" }),
    progress: (element) => {
      if (step === null || step.mode === "step" || step.count === 1) return undefined;
      const vars = { current: step.index + 1, total: step.count };
      return styled(element, slots.progress(), { "data-slot": "tour-progress" }).children(
        h.span
          .attr("aria-hidden", "true")
          .class(slots.dots())
          .children(
            Array.from({ length: step.count }, (_, at) =>
              h.span
                .key(String(at))
                .class(slots.dot())
                .attr("data-current", at === step.index ? "" : undefined)
            )
          ),
        h.span.attr("aria-hidden", "true").children(format("count", vars)),
        h.span.attr("aria-live", "polite").class(slots.announcement()).children(format("announcement", vars))
      );
    },
    // The locale is already resolved, so the button needs no `LocaleReader` and no key. A view may
    // draw two in one popup, and the button stays mounted when `label` comes or goes.
    close,
    // The corner button draws the same decorated `close` the consumer receives.
    closeButton: (options = {}) =>
      cornerCloseLeaf(h, close, {
        slot: "tour-close",
        label:
          options.label ??
          new LocalizedStringFormatter(raw.locale ?? DEFAULT_LOCALE, overlayCloseStrings).format("close"),
        class: "hit-area-1",
      }),
    skip: (element, label) =>
      raw.skip(stepButton(element, "tour-skip", "ghost", slots.skip())).children(label ?? format("skip")),
    prev: (element, label) =>
      raw.prev(stepButton(element, "tour-prev", "outline")).children(label ?? format("back")),
    next: (element, label) =>
      raw
        .next(stepButton(element, "tour-next", "default"))
        .children(label ?? format(raw.showsDone ? "done" : "next")),
    content: (options, ...body) =>
      raw
        .portal(h.div)
        ?.children(
          raw.center(h.div),
          raw.spotlight === null
            ? null
            : raw
                .backdrop(styled(h.div, overlaySpotlightBackdropClass, { "data-slot": "tour-backdrop" }))
                ?.children(
                  raw.highlight(
                    styled(
                      h.div,
                      cn(
                        slots.highlight(),
                        overlaySpotlightTintClass,
                        raw.outlined ? slots.outline() : undefined
                      ),
                      { "data-slot": "tour-cutout" }
                    ),
                    raw.spotlight
                  )
                ),
          raw.ring === null
            ? null
            : raw.highlight(
                styled(h.div, slots.highlight({ className: slots.ring() }), { "data-slot": "tour-ring" }),
                raw.ring
              ),
          raw
            .positioner(h.div)
            .children(
              raw
                .popup(styled(h.div.class(options.class), slots.popup(), { "data-slot": "tour-popup" }))
                .children(...body)
            )
        ) ?? View.text(""),
  };
};

/**
 * The popup a tour's run shows, anchored to the shown step's element: the kit's `Popover`, opened
 * while a step of `props.tour` is on screen. Draw it inside a `Tour`'s view, at any depth. The
 * `view` gets the step and Fuse's parts; `content` draws the popup around the body.
 *
 * @template Msg - The message the consumer's view sends.
 * @template RV - What the view requires.
 * @param h - The consumer's view helper.
 * @param options - The popup's props, an optional `key` and the `view`.
 * @returns The popup's reader, which draws the kit popover.
 */
export const TourPopup = <Msg, RV = never>(
  h: Html.H<Msg>,
  options: {
    /** The popup's key among its parent's popups, for more than one tour's popup in one view. */
    readonly key?: string | undefined;
    /** The tour, the placement, the focus and modal options, the spotlight, the ring and the locale. */
    readonly props: TourPopupProps;
    /** Draws the popup from its parts. */
    readonly view: (popup: TourPopupParts<Msg>) => View.Content<NoInfer<Msg>, RV>;
    /**
     * Called when the popup's reader fails outside the `view`. A throw in the `view` does not call
     * it. That throw ends the run as `error`, and the `Tour` emits `Failed` with the source `"part"`.
     */
    readonly onFailure?: View.Child.Options<TourPopupProps, never, Msg>["onFailure"];
  }
) =>
  TourPopupReader<Msg, RV>(h, {
    key: options.key,
    props: options.props,
    onFailure: options.onFailure,
    view: (raw) => options.view(popupParts(h, raw)),
  });

/** The props of a `TourTarget`: the tour and the step whose element the target is. */
export const TourTargetProps = Schema.Struct({ tour: TourDefinitionSchema, step: Schema.String });

/**
 * The element a step points at, as a headless reader of the `Tour` above it. Its `root` part writes
 * the step's `data-tour-step` entry, `data-slot="tour-target"`, `data-active` while the step is on
 * screen, and an `id` when the element has none. `active` says whether the step is on screen.
 */
export const TourTarget = Html.component({
  name: "FuseTourTarget",
  props: TourTargetProps,
  model: Schema.Struct({}),
  message: Schema.Never,
  reads: {
    tour: {
      provider: Tour,
      report: (_model, props, id) => tourReaderReport(props.tour, id),
    },
  },
}).make({
  init: () => ({}),
  update: ($) => $.model,
  parts: (p) => {
    const key = tourStepKey(p.props.tour.id, p.props.step);
    const shown = p.reads.tour.session.shown;
    const active = shown !== null && tourStepKey(shown.tourId, shown.stepId) === key;
    return {
      active,
      root: p.part((b) =>
        b
          .attrs({ "data-slot": "tour-target", "data-active": active ? "" : undefined })
          .onMount(MarkTourTree({ tree: p.reads.tour.tree }))
          .forward((node) => {
            // An element can serve several tours: the attribute keeps each entry it already names.
            const held = node.elementAttrs[TOUR_STEP_ATTRIBUTE];
            const entries =
              held === undefined
                ? []
                : String(held)
                    .split(/\s+/)
                    .filter((entry) => entry !== "");
            const marked = node.attr(TOUR_STEP_ATTRIBUTE, [...new Set([...entries, key])].join(" "));
            return node.elementAttrs.id === undefined ? marked.attr("id", tourTargetId(key)) : marked;
          })
      ),
    };
  },
});

/** The props of a `TourBeacon`: the tour it starts, its step, its name and the locale. */
export const TourBeaconProps = Schema.Struct({
  tour: TourDefinitionSchema,
  step: Schema.optional(Schema.String),
  label: Schema.optional(Schema.String),
  locale: Schema.optional(SupportedLocaleSchema),
});

const TourBeaconMessage = UiSchema.TaggedEnum({ Pressed: {} });

const TourBeaconReader = Html.component({
  name: "FuseTourBeacon",
  props: TourBeaconProps,
  model: Schema.Struct({}),
  message: TourBeaconMessage,
  reads: {
    tour: {
      provider: Tour,
      report: (_model, props, id) => tourReaderReport(props.tour, id),
    },
    locale: { provider: LocaleProvider, optional: true },
  },
}).make({
  init: () => ({}),
  update: {
    Pressed: ($) => {
      const { tour, step } = $.props;
      const at = step ?? tour.steps[0];
      return at === undefined || tourStateOf($.reads.tour.session, tour.id) === "active"
        ? $.model
        : $.send(Tour, requestTour(TourRequest.Start({ tour, at })));
    },
  },
  parts: (p) => {
    const { tour, step, label } = p.props;
    const stepId = step ?? tour.steps[0];
    const state = tourStateOf(p.reads.tour.session, tour.id);
    const key = stepId === undefined ? "" : tourStepKey(tour.id, stepId);
    return {
      // A finished tip never flashes: nothing shows until storage answers, and nothing once done.
      shows: stepId !== undefined && state !== "unknown" && state !== "completed" && state !== "dismissed",
      label: label ?? formatterIn(p.props.locale ?? p.reads.locale?.locale)("beacon"),
      button: p.part("button", (b) =>
        b
          .attrs({
            type: "button",
            [TOUR_STEP_ATTRIBUTE]: key,
            "aria-haspopup": "dialog",
            "aria-expanded": state === "active" ? "true" : "false",
          })
          // A consumer's own `id` stays, and the popup anchors to it.
          .forward((node) => (node.elementAttrs.id === undefined ? node.attr("id", tourTargetId(key)) : node))
          .on("click", TourBeaconMessage.Pressed())
          .onMount(MarkTourTree({ tree: p.reads.tour.tree }))
      ),
    };
  },
});

/**
 * A small pulsing dot that starts a tour when pressed, for a tip beside a feature. It is the element
 * of the tour's step, so the popup points at it. It draws nothing until storage answers and nothing
 * once the tour is completed or dismissed. The pulse runs three times and only with motion allowed.
 *
 * @template Msg - The message the consumer's view sends.
 * @param h - The consumer's view helper.
 * @param options - The beacon's props, the consumer's `h.button` and an optional `key`.
 * @returns The beacon's reader.
 */
export const TourBeacon = <Msg>(
  h: Html.H<Msg>,
  options: {
    readonly key?: string | undefined;
    readonly props: typeof TourBeaconProps.Type;
    readonly element?: TagBuilder<Msg, never, "button"> | undefined;
  }
) =>
  TourBeaconReader<Msg>(h, {
    key: options.key,
    props: options.props,
    view: (beacon) =>
      beacon.shows
        ? beacon
            .button(
              styled(
                (options.element ?? h.button).attrs({
                  "data-size": "icon-sm",
                  "data-skeleton-part": "button",
                  "aria-label": beacon.label,
                }),
                cn(buttonVariants({ variant: "ghost", size: "icon-sm" }), slots.beacon()),
                { "data-slot": "tour-beacon" }
              )
            )
            .children(
              h.span.attr("aria-hidden", "true").class(slots.beaconPulse()),
              h.span.attr("aria-hidden", "true").class(slots.beaconDot())
            )
        : View.text(""),
  });

/** The props of a `TourAutoStart`: the tour, how long to wait after mount, and whether it is on. */
export const TourAutoStartProps = Schema.Struct({
  tour: TourDefinitionSchema,
  delayMs: Schema.optional(Schema.Finite),
  enabled: Schema.optional(Schema.Boolean),
});

/**
 * Starts a tour on its own once it is due: `delayMs` after it mounts, 500 when left out, once
 * storage answered, while no other tour runs and the `Tour`'s cooldown has passed. It never starts a
 * finished tour, or one an outside press or an error ended on this page, and it tries once per
 * mount. Among tours due at once, the highest `priority` starts. An auto-started run resumes at the
 * step the user last saw. It draws a hidden `span`, which marks the tree it is drawn in as the
 * `Tour`'s, so a tour it starts finds its steps there, in a frame or a shadow root too. React Fuse's
 * `useAutoStartTour`, which draws nothing.
 */
export const TourAutoStart = Html.component({
  name: "FuseTourAutoStart",
  props: TourAutoStartProps,
  model: Schema.Struct({}),
  message: Schema.Never,
  reads: {
    tour: {
      provider: Tour,
      report: (_model, props, id) => ({
        reader: id("auto"),
        tour: props.tour,
        candidate: props.enabled !== false,
        delayMs: props.delayMs ?? 500,
      }),
    },
  },
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => h.span.attr("hidden", "").onMount(MarkTourTree({ tree: h.reads.tour.tree })),
});
