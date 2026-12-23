// The Carousel's behavior: a headless component in the kit's style, as `file-intake.ts` is. The
// consumer's model holds the page, every page change is a `RequestedIndex` event, and the parts take
// the consumer's builders. `carousel.ts` draws the parts with Fuse's recipe, buttons and icons.
import { LocalizedStringFormatter } from "@internationalized/string";
import * as Html from "effect/ui/html/Html";

import { clampIndex } from "@elmeragroup/fuse-core/components/carousel/carousel-pages";
import { carouselStrings } from "@elmeragroup/fuse-core/components/carousel/intl/index";

import { LocaleProvider } from "../locale-provider";
import {
  CarouselEvents,
  CarouselMessage,
  CarouselModel,
  CarouselProps,
  initialModel,
  stateOf,
} from "./carousel-model";
import type { PageChange } from "./carousel-model";
import { SLIDE_MARKER, TrackRotation, TrackViewport } from "./carousel-mounts";
import { DEFAULT_LOCALE } from "./locale-reader";

/** The flag attributes Fuse writes: an empty value while on, absent while off. */
const flag = (on: boolean): string | undefined => (on ? "" : undefined);

/**
 * Adds a press or a turn to those waiting for the viewport to measure. The earlier ones stay, since
 * Previous and Next move from the page those lead to.
 *
 * @param model - The carousel's model.
 * @param change - The press or the turn.
 * @returns The model's fields that hold it.
 */
const waiting = (model: CarouselModel, change: PageChange): Pick<CarouselModel, "changes" | "pending"> => ({
  changes: model.changes + 1,
  pending: { seq: model.changes + 1, asked: [...(model.pending?.asked ?? []), change] },
});

/** The page a press or a turn asks for when the carousel is on `page`, before it is clamped. */
const targetOf = (change: PageChange, page: number): number => {
  switch (change.reason) {
    case "previous":
      return page - 1;
    case "next":
      return page + 1;
    default:
      return change.index;
  }
};

/**
 * The rotation choice after a press or a gesture. While `autoplay` is off there is no rotation to
 * choose about, so the choice stays, and turning `autoplay` on still finds it `unread`.
 *
 * @param $ - The update's props and model.
 * @param choice - What the user chose.
 * @returns The choice to store.
 */
const chosen = (
  $: { readonly props: CarouselProps; readonly model: CarouselModel },
  choice: CarouselModel["choice"]
): CarouselModel["choice"] => ($.props.autoplay === undefined ? $.model.choice : choice);

/** Whether the consumer gave a part children of its own. */
export const hasContent = (node: { readonly content: ReadonlyArray<unknown> | undefined }): boolean =>
  node.content !== undefined && node.content.length > 0;

/**
 * The carousel's behavior. `root` is the region and runs rotation, `viewport` runs core's engine
 * and writes each slide's state onto the slide's element, `slide` marks a slide, and the controls
 * send the presses.
 */
export const CarouselCore = Html.component({
  name: "FuseCarousel",
  props: CarouselProps,
  model: CarouselModel,
  message: CarouselMessage,
  events: CarouselEvents,
  reads: { provider: { provider: LocaleProvider, optional: true } },
  restore: false,
}).make({
  init: () => initialModel,
  update: {
    Measured: ($, measurement) => $.evolve({ ...measurement, measured: true }),
    Scrolled: ($, { page, pageCount }) => {
      const next = clampIndex(page, pageCount);
      return next === clampIndex($.props.index, $.model.pageCount)
        ? $.model
        : $.emit(CarouselEvents.RequestedIndex({ index: next, reason: "scroll" }));
    },
    // The user acting on the viewport stops rotation, whether or not the page changes.
    Interacted: ($) => $.evolve({ choice: chosen($, "stopped") }),
    Settled: ($) => $.evolve({ settled: $.model.settled + 1 }),
    // A press or a turn waits for the viewport to measure, as React Fuse's Root measures before it
    // resolves one, since an inherited layout change can move the pages without any report.
    PressedEdge: ($, { step }) => {
      const state = stateOf($.props, $.model);
      // Previous and Next stay focusable at their ends, where a press does nothing. While a change
      // waits, the page shown is not the one this press moves from, so `Resolved` decides.
      if ($.model.pending === null && (step < 0 ? !state.canPrevious : !state.canNext)) return $.model;
      return $.evolve({
        choice: chosen($, "stopped"),
        ...waiting($.model, { reason: step < 0 ? "previous" : "next" }),
      });
    },
    // A press is the user's, so it stops rotation, even when the page stays.
    PressedIndicator: ($, { index }) =>
      $.evolve({
        choice: chosen($, "stopped"),
        ...waiting($.model, { reason: "indicator", index }),
      }),
    Resolved: ($, { seq, pageCount }) => {
      const pending = $.model.pending;
      if (pending?.seq !== seq) return $.model;
      let page = stateOf($.props, $.model).index;
      let resolved = $.evolve({ pending: null });
      // Each change makes its own request, from the page the one before it asked for.
      for (const change of pending.asked) {
        const next = clampIndex(targetOf(change, page), pageCount);
        if (next === page) continue;
        page = next;
        resolved = resolved.emit(CarouselEvents.RequestedIndex({ index: next, reason: change.reason }));
      }
      return resolved;
    },
    PressedAutoplay: ($) =>
      $.evolve({ choice: chosen($, stateOf($.props, $.model).rotating ? "stopped" : "playing") }),
    Rotated: ($) => {
      const state = stateOf($.props, $.model);
      if (!state.running) return $.model;
      const next = state.index >= state.pageCount - 1 ? 0 : state.index + 1;
      return $.evolve(waiting($.model, { reason: "autoplay", index: next }));
    },
    // The read settles only a choice still `unread`, as React Fuse's layout effect does, so a press
    // that landed before it stands.
    ReadRotation: ($, { hovered, focused, hidden, reduced }) => {
      const read = focused ? "stopped" : "auto";
      return $.evolve({
        hovered,
        hidden,
        reduced,
        choice: $.model.choice === "unread" ? read : $.model.choice,
      });
    },
    LeftRotation: ($) => $.evolve({ choice: "unread", hovered: false }),
    Hovered: ($, { hovered }) => $.evolve({ hovered }),
    FocusedByKeyboard: ($) => ($.model.choice === "playing" ? $.model : $.evolve({ choice: "stopped" })),
    ChangedVisibility: ($, { hidden }) => $.evolve({ hidden }),
    ChangedMotion: ($, { reduced }) => $.evolve({ reduced }),
  },
  parts: (p, model) => {
    const props = p.props;
    const orientation = props.orientation ?? "horizontal";
    const locale = props.locale ?? p.reads.provider?.locale ?? DEFAULT_LOCALE;
    const strings = new LocalizedStringFormatter(locale, carouselStrings);
    const state = stateOf(props, model);
    const live = state.running ? "off" : "polite";
    const owner = p.id("slides");
    return {
      ...state,
      orientation,
      root: p.part("div", (b) =>
        b
          .attrs({
            "data-slot": "carousel",
            "data-orientation": orientation,
            role: "region",
            "aria-roledescription": strings.format("carousel"),
          })
          .onMount(
            TrackRotation({
              enabled: props.autoplay !== undefined,
              running: state.running,
              delay: props.autoplay?.delay ?? 0,
              index: state.index,
              pageCount: state.pageCount,
            })
          )
      ),
      viewport: p.part("div", (b) =>
        b
          .attrs({
            "data-slot": "carousel-viewport",
            tabindex: "0",
            "aria-live": live,
            "aria-atomic": "false",
          })
          .onMount(
            TrackViewport({
              owner,
              index: state.index,
              settled: model.settled,
              orientation,
              pending: model.pending?.seq ?? 0,
              locale,
            })
          )
      ),
      // The viewport's mount finds each slide by its marker and writes `inert` and the place name
      // onto its element, so that state follows the element the renderer moves by the consumer's
      // key, however it is chained.
      slide: p.part("div", (b) =>
        b.attrs({
          "data-slot": "carousel-slide",
          [SLIDE_MARKER]: owner,
          role: "group",
          "aria-roledescription": strings.format("slide"),
        })
      ),
      indicators: p.part("div", (b) =>
        b.attrs({
          "data-slot": "carousel-indicators",
          role: "group",
          "aria-label": strings.format("indicators"),
        })
      ),
      indicator: p.part("button", (b, index: number) => {
        const current = state.index === index;
        const slide = model.leading[index] ?? index;
        return b
          .attrs({
            "data-slot": "carousel-indicator",
            type: "button",
            "aria-disabled": current ? "true" : undefined,
            "data-current": flag(current),
          })
          .on("click", CarouselMessage.PressedIndicator({ index }))
          .forward((node) =>
            hasContent(node) || node.elementAttrs["aria-label"] !== undefined
              ? node
              : node.attr(
                  "aria-label",
                  strings.format("indicator", { position: slide + 1, count: model.slideCount })
                )
          );
      }),
      status: p.part("div", (b) =>
        b
          .attrs({ "data-slot": "carousel-status", "aria-live": live, "aria-atomic": "true" })
          .forward((node) =>
            hasContent(node) || state.pageCount === 0
              ? node
              : node.children(strings.format("status", { position: state.index + 1, count: state.pageCount }))
          )
      ),
      previous: p.part("button", (b) =>
        b
          .attrs({ "data-slot": "carousel-previous" })
          .on("click", CarouselMessage.PressedEdge({ step: -1 }))
          .forward((node) =>
            node.elementAttrs["aria-label"] === undefined
              ? node.attr("aria-label", strings.format("previous"))
              : node
          )
      ),
      next: p.part("button", (b) =>
        b
          .attrs({ "data-slot": "carousel-next" })
          .on("click", CarouselMessage.PressedEdge({ step: 1 }))
          .forward((node) =>
            node.elementAttrs["aria-label"] === undefined
              ? node.attr("aria-label", strings.format("next"))
              : node
          )
      ),
      autoplay: p.part("button", (b, startLabel: string | undefined, stopLabel: string | undefined) =>
        b
          .attrs({ "data-slot": "carousel-autoplay" })
          .on("click", CarouselMessage.PressedAutoplay())
          .forward((node) =>
            node.elementAttrs["aria-label"] !== undefined
              ? node
              : node.attr(
                  "aria-label",
                  state.rotating
                    ? (stopLabel ?? strings.format("stopRotation"))
                    : (startLabel ?? strings.format("startRotation"))
                )
          )
      ),
    };
  },
});
