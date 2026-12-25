// The scatter chart's headless core: React Fuse's scatter store as one model, the walk's transitions
// from core, the surface's option handoff, the tooltip's lifecycle and the announcement. Its parts
// carry the mounts and the attributes React Fuse's Root writes, and `scatter-chart.ts` draws the
// consumer's parts around them.
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";

import { CHART_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/chart-strings";
import {
  focusPoint,
  stepPoint,
  walkPosition,
} from "@elmeragroup/fuse-core/components/chart/layout/scatter-model";
import type { ScatterModel } from "@elmeragroup/fuse-core/components/chart/layout/scatter-model";
import { walkStepOf } from "@elmeragroup/fuse-core/components/chart/layout/walk-step";
import {
  scatterCarry,
  scatterDismiss,
  scatterEnter,
  scatterHover,
  scatterLeave,
  scatterPress,
  scatterRelease,
  scatterReopen,
  scatterStep,
  scatterTogglePin,
  scatterWalkStart,
} from "@elmeragroup/fuse-core/components/chart/scatter-chart-store";
import {
  scatterDescription,
  scatterOptionName,
} from "@elmeragroup/fuse-core/components/chart/scatter-chart-text";
import { withinFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import {
  closedTooltip,
  focusLanded,
  handedOff,
  reentered,
  showedPage,
  steppedTooltip,
  toggledTable,
} from "./chart-core-steps";
import { FocusTable } from "./chart-measure";
import { plotInteraction } from "./chart-spoken";
import { TrackTooltipDismissal } from "./chart-tooltip-dismissal";
import { DrawScatter } from "./scatter-draw";
import { ScatterCoreMessage, ScatterCoreModel, ScatterCoreProps } from "./scatter-model";
import type { ScatterOption } from "./scatter-model";
import { TrackScatterPoint } from "./scatter-track-point";

const CHART_ID = "scatter";

/** The current option: the last one, or the entry option before any. */
const currentOption = (model: ScatterCoreModel): ScatterOption =>
  model.options.at(-1) ?? { n: 0, entry: true };

/** A keyboard step that mounts a new option, as React Fuse's option handoff steps. */
const stepped = (model: ScatterCoreModel): ScatterCoreModel =>
  handedOff(model, currentOption(model), (n) => ({ n, entry: false }));

/** A key on the option, as React Fuse's scatter surface handles one. */
const pressedKey = (model: ScatterCoreModel, to: ScatterModel, key: string): ScatterCoreModel => {
  const now = scatterCarry(model, to);
  if (now.place === null) return now;
  const step = walkStepOf(key);
  if (step !== undefined)
    return scatterStep(stepped(now), to, stepPoint(to, now.place, now.focus, step), now.focus);
  const seriesStep = key === "ArrowDown" ? 1 : key === "ArrowUp" ? -1 : 0;
  if (seriesStep !== 0) {
    // The focus cycles "all series" first, then each series with points, in config order.
    const drawn = [-1, ...to.series.flatMap(({ xs, seriesIndex }) => (xs.length > 0 ? [seriesIndex] : []))];
    const index = drawn.indexOf(now.focus);
    const focus = drawn[Math.max(0, Math.min(drawn.length - 1, index + seriesStep))] ?? -1;
    return focus === now.focus ? now : scatterStep(stepped(now), to, focusPoint(to, now.place, focus), focus);
  }
  if (key === "Enter" || key === " ") return scatterTogglePin(now, to);
  return now;
};

/** The model after one message, before the tooltip's lifecycle. */
const stepOfMessage = (
  model: ScatterCoreModel,
  props: ScatterCoreProps,
  message: ScatterCoreMessage
): ScatterCoreModel => {
  const to = props.text.model;
  const tracked = (type: string) => (model.input === type ? model : { ...model, input: type });
  switch (message._tag) {
    case "Carried":
      // The update carried the walk through the drawn model before this step.
      return model;
    case "Drew":
      return model.phase === "started" ? model : { ...model, phase: "started" };
    case "Measured":
      return model.measured === message.measured ? model : { ...model, measured: message.measured };
    case "ChangedMarks":
      return { ...model, marks: message.marks };
    case "PointerMoved":
      // A pick in a model the chart no longer draws names no point of this one.
      return message.model === to
        ? scatterHover(tracked(message.type), to, message.point)
        : tracked(message.type);
    case "PointerLeft":
      return scatterLeave(model);
    case "Pressed":
      return message.model === to ? scatterPress(model, to, message.point) : model;
    case "PressedOption": {
      const now = scatterCarry(model, to);
      return now.place === null ? now : scatterPress(now, to, now.active ?? now.place);
    }
    case "PressedKey":
      return pressedKey(model, to, message.key);
    case "Focused": {
      if (message.within) return focusLanded(model);
      const entered = scatterEnter(model, to);
      return entered.options.length === 0 ? { ...entered, options: [currentOption(entered)] } : entered;
    }
    case "Blurred": {
      const released = message.tapped ? model : scatterRelease(model);
      return reentered(released, (n) => ({ n, entry: true }));
    }
    case "Touched":
      return scatterReopen(tracked(message.type));
    case "Tracked":
      return tracked(message.type);
    case "Dismissed": {
      const next = scatterDismiss(model, to);
      return message.outside ? scatterReopen(next) : next;
    }
    case "ChangedMotion":
      return model.reduced === message.reduced ? model : { ...model, reduced: message.reduced };
    case "ToggledTable":
      return toggledTable(model);
    case "ShowedPage":
      return showedPage(model, message.key, message.status);
    case "ClosedTooltip":
      return closedTooltip(model);
  }
};

/**
 * The tooltip's lifecycle after a step, which holds the point and the model it showed while its
 * fade runs.
 */
const tooltipOf = (before: ScatterCoreModel, after: ScatterCoreModel): ScatterCoreModel =>
  steppedTooltip(
    after,
    before.active === null ? null : { id: before.active, model: before.model },
    after.active === null ? null : after.source
  );

/** One option of the surface's listbox: its id and its attributes. */
export type ScatterOptionView = {
  readonly id: string;
  readonly attributes: Readonly<Record<string, string | undefined>>;
};

export const ScatterCore = Html.component({
  name: "FuseScatterChart",
  props: ScatterCoreProps,
  model: ScatterCoreModel,
  message: ScatterCoreMessage,
  restore: false,
}).make({
  init: ({ props }) => ({
    ...scatterWalkStart(props.text.model),
    options: [],
    optionCount: 0,
    phase: "waiting",
    reduced: false,
    measured: false,
    input: null,
    marks: {},
    announcement: { text: "", count: 0 },
    table: { shown: false, page: null },
    tooltip: { held: null, openedBy: null },
  }),
  update: ($, message) => {
    // Every step starts from the walk carried into the props' model, as React Fuse's store carries it.
    // A drawn model carries the walk through it first, so a pin lost to an empty model stays lost
    // when the next model has the rows again, as React Fuse's store carries through every model.
    const drawn = message._tag === "Carried" ? scatterCarry($.model, message.model) : $.model;
    const before = scatterCarry(drawn, $.props.text.model);
    const next = tooltipOf(before, stepOfMessage(before, $.props, message));
    return next === $.model ? $.model : $.set(next);
  },
  parts: (p, stored) => {
    const props = p.props;
    const { text } = props;
    const { model: scatter, locale } = text;
    const id = p.id(CHART_ID);
    // The walk in the props' model: the stored ids carried through the transition every step runs.
    const model = scatterCarry(stored, scatter);
    const strings = CHART_STRINGS[locale];
    const { place, focus, active } = model;
    const interaction = plotInteraction(id, model.measured && place !== null);
    const options = model.options.length === 0 ? [currentOption(model)] : model.options;
    const current = currentOption(model);
    const stepped = model.options.length > 1 ? (model.options.at(-1)?.n ?? null) : null;
    const optionViews = (): ScatterOptionView[] => {
      if (place === null) return [];
      const { position, size } = walkPosition(scatter, place, focus);
      const label = scatterOptionName(text, place);
      return options.map((option) => {
        const optionId = `${id}-option-${String(option.n)}`;
        return {
          id: optionId,
          attributes: {
            id: optionId,
            role: "option",
            // A plot option is never selected. Without aria-selected, Chromium reports the focused
            // option as selected.
            "aria-selected": "false",
            "data-slot": "chart-scatter-option",
            "data-focus-ring-control": "",
            // The option takes Tab from the first measured draw on, as React Fuse's does.
            tabindex: option.n === current.n && model.measured ? "0" : "-1",
            "aria-label": label,
            "aria-posinset": String(position),
            "aria-setsize": String(size),
            "aria-describedby": option.entry ? interaction.describedBy : undefined,
          },
        };
      });
    };
    // The point the popup shows: the active one, or the one a closing popup holds in this model.
    const held = model.tooltip.held?.model === scatter ? model.tooltip.held.id : null;
    const open = active !== null && model.measured;
    return {
      id,
      text,
      model,
      strings,
      locale,
      /** The point the readout parts print, or null. */
      shown: active ?? held,
      /** Whether the popup is open: a point is active and the plot is measured. */
      open,
      optionViews,
      description: `${id}-description`,
      descriptionText: props.description ?? scatterDescription(text),
      instructions: interaction.instructions,
      root: p.part("figure", (b) =>
        b.attrs({
          "data-slot": "chart",
          "data-chart": "scatter",
          "data-active": active === null ? undefined : (model.source ?? ""),
          "data-pinned": model.pinned && active !== null ? "" : undefined,
          "aria-label": props.label,
          "aria-labelledby": props.labelledBy,
        })
      ),
      /** The frame, and the mount that runs the Root's runtime over the parts inside it. */
      frame: p.part("div", (b) =>
        b.attr("data-slot", "chart-frame").onMount(
          DrawScatter({
            chart: id,
            scatter,
            config: text.config,
            intro: props.intro,
            reduced: model.reduced,
            phase: model.phase,
            active,
            place,
            tooltip: active ?? held,
            held: held !== null && active === null,
            marks: model.marks,
          })
        )
      ),
      plot: p.part("div", (b) =>
        b.attrs({ "data-slot": "chart-plot", "data-skeleton-part": "chart-plot", "aria-hidden": "true" })
      ),
      surface: p.part("div", (b) =>
        b
          .attrs({
            id: `${id}-surface`,
            role: "listbox",
            ...interaction.surface,
            "data-slot": "chart-surface",
            "data-pinned": model.pinned ? "" : undefined,
            "aria-orientation": "horizontal",
            "aria-label": props.labelledBy === undefined ? strings.surfaceName(props.label ?? "") : undefined,
            "aria-labelledby":
              props.labelledBy === undefined ? undefined : `${props.labelledBy} ${id}-surface-name`,
            class: withinFocusRingClass,
          })
          .onMount(
            TrackScatterPoint({
              chart: id,
              scatter,
              active,
              source: model.source,
              pinned: model.pinned,
              focus: stepped,
            })
          )
      ),
      status: p.part("div", (b) => b.attrs({ role: "status", "data-slot": "chart-status" })),
      /** The table's show and hide button. */
      tableToggle: p.part("button", (b) => b.on("click", ScatterCoreMessage.ToggledTable())),
      /** A table page button: a press shows the page with this key and announces its status. */
      tablePage: p.part("button", (b, key: number, status: string) =>
        b.on("click", ScatterCoreMessage.ShowedPage({ key, status }))
      ),
      /** The tooltip's popup: Escape and a press outside the figure dismiss it while it is open. */
      tooltipPopup: p.part("div", (b) =>
        b.onMount(
          TrackTooltipDismissal({ open }).pipe(
            Mount.map((outside) => ScatterCoreMessage.Dismissed({ outside }))
          )
        )
      ),
      /** The table, which takes focus when the table is shown. */
      tableContent: p.part("table", (b) => b.onMount(FocusTable({ shown: model.table.shown }))),
    };
  },
});
