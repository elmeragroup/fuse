// The live line chart's headless core: what React Fuse's live line Root keeps in React state, the
// shown feed, the active reading, the option handoff, the table and the announcement, as one model.
// The clock, the pointer and every frame live in the frame's mount, which reports here when the
// shown feed, the active reading or a value axis's sizing labels change.
import * as Html from "effect/ui/html/Html";

import { CHART_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/chart-strings";
import { LIVE_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/live-strings";
import {
  liveDescription,
  liveOptionName,
} from "@elmeragroup/fuse-core/components/chart/live-line-chart-text";
import { initialLiveFit } from "@elmeragroup/fuse-core/components/chart/live-line-sizer";
import { liveNamedIndex } from "@elmeragroup/fuse-core/components/chart/live-line-store";
import { withinFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import { focusLanded, handedOff, reentered, showedPage, toggledTable } from "./chart-core-steps";
import { FocusTable } from "./chart-measure";
import { plotInteraction } from "./chart-spoken";
import { DrawLive } from "./live-line-draw";
import { LiveCoreMessage, LiveCoreModel, LiveCoreProps } from "./live-line-model";
import type { LiveOption } from "./live-line-model";

const CHART_ID = "live";

/** The current option: the last one, or the entry option before any. */
const currentOption = (model: LiveCoreModel): LiveOption => model.options.at(-1) ?? { n: 0, entry: true };

/** The model after one message. */
const stepOf = (model: LiveCoreModel, message: LiveCoreMessage): LiveCoreModel => {
  switch (message._tag) {
    case "ShowedFeed":
      return { ...model, shown: message.feed };
    case "SizedAxes":
      return { ...model, sizerFit: message.fit };
    case "Activated": {
      const { active } = message;
      // A key opens the tooltip at once, and a pointer with its entrance, so the popup keeps what
      // opened it while it stays open.
      const openedBy = active === null ? null : model.active === null ? active.source : model.openedBy;
      return { ...model, active, openedBy };
    }
    case "HandedOff":
      return handedOff(model, currentOption(model), (n) => ({ n, entry: false }));
    case "Focused":
      return focusLanded(model);
    case "Blurred":
      return reentered(model, (n) => ({ n, entry: true }));
    case "Measured":
      return model.measured ? model : { ...model, measured: true };
    case "ChangedMotion":
      return model.reduced === message.reduced ? model : { ...model, reduced: message.reduced };
    case "HeldWidest": {
      if ((model.widest[message.sizer] ?? null) === message.text) return model;
      const { [message.sizer]: _, ...rest } = model.widest;
      return { ...model, widest: message.text === null ? rest : { ...rest, [message.sizer]: message.text } };
    }
    case "ToggledTable":
      return toggledTable(model);
    case "ShowedPage":
      return showedPage(model, message.key, message.status);
  }
};

/** One option of the surface's listbox: its id and its attributes. */
export type LiveOptionView = {
  readonly id: string;
  readonly attributes: Readonly<Record<string, string | undefined>>;
};

export const LiveCore = Html.component({
  name: "FuseLiveLineChart",
  props: LiveCoreProps,
  model: LiveCoreModel,
  message: LiveCoreMessage,
  restore: false,
}).make({
  init: ({ props }) => ({
    shown: props.feed,
    sizerFit: initialLiveFit(props.feed),
    active: null,
    options: [],
    optionCount: 0,
    reduced: false,
    measured: false,
    widest: {},
    announcement: { text: "", count: 0 },
    table: { shown: false, page: null },
    openedBy: null,
  }),
  update: ($, message) => {
    const next = stepOf($.model, message);
    return next === $.model ? $.model : $.set(next);
  },
  parts: (p, model) => {
    const props = p.props;
    const { text } = props;
    const { locale } = text;
    const id = p.id(CHART_ID);
    const strings = CHART_STRINGS[locale];
    const { shown, active } = model;
    const { points } = shown;
    const interaction = plotInteraction(id, model.measured && points.length > 0);
    const options = model.options.length === 0 ? [currentOption(model)] : model.options;
    const current = currentOption(model);
    const stepped = model.options.length > 1 ? (model.options.at(-1)?.n ?? null) : null;
    const mode = props.paused ? "paused" : model.reduced ? "still" : "live";
    const optionViews = (): LiveOptionView[] => {
      const latest = points.at(-1);
      if (latest === undefined) return [];
      // The option names what the plot shows, which a paused chart holds while the feed moves on.
      const named = points[liveNamedIndex(points, active)] ?? latest;
      const label = liveOptionName(text, named);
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
            "data-slot": "live-line-chart-option",
            "data-focus-ring-control": "",
            // The option takes Tab from the first measured draw on, as React Fuse's does.
            tabindex: option.n === current.n && model.measured ? "0" : "-1",
            "aria-label": label,
            "aria-describedby": option.entry ? interaction.describedBy : undefined,
          },
        };
      });
    };
    return {
      id,
      text,
      model,
      strings,
      locale,
      mode,
      optionViews,
      description: `${id}-description`,
      // The description reads the feed the plot shows, as every readout does, so a paused chart's
      // description holds still with it.
      descriptionText: props.description ?? liveDescription(text, points, shown.duration, shown.tip),
      instructions: interaction.instructions,
      instructionsText: LIVE_STRINGS[locale].instructionsLive,
      root: p.part("figure", (b) =>
        b.attrs({
          "data-slot": "chart",
          "data-chart": "live-line",
          "aria-label": props.label,
          "aria-labelledby": props.labelledBy,
        })
      ),
      /** The frame, and the mount that runs the Root's clock and draws every frame inside it. */
      frame: p.part("div", (b) =>
        b.attr("data-slot", "chart-frame").onMount(
          DrawLive({
            chart: id,
            feed: props.feed,
            text,
            mode,
            measured: model.measured,
            focus: stepped,
            current: current.n,
            widest: model.widest,
            issues: props.issues,
          })
        )
      ),
      plot: p.part("div", (b) =>
        b.attrs({ "data-slot": "chart-plot", "data-skeleton-part": "chart-plot", "aria-hidden": "true" })
      ),
      surface: p.part("div", (b) =>
        b.attrs({
          id: `${id}-surface`,
          role: "listbox",
          ...interaction.surface,
          "data-slot": "chart-surface",
          "aria-orientation": "horizontal",
          "aria-label": props.labelledBy === undefined ? strings.surfaceName(props.label ?? "") : undefined,
          "aria-labelledby":
            props.labelledBy === undefined ? undefined : `${props.labelledBy} ${id}-surface-name`,
          class: withinFocusRingClass,
        })
      ),
      status: p.part("div", (b) => b.attrs({ role: "status", "data-slot": "chart-status" })),
      /** The table's show and hide button. */
      tableToggle: p.part("button", (b) => b.on("click", LiveCoreMessage.ToggledTable())),
      /** A table page button: a press shows the page with this key and announces its status. */
      tablePage: p.part("button", (b, key: number, status: string) =>
        b.on("click", LiveCoreMessage.ShowedPage({ key, status }))
      ),
      /** The table, which takes focus when the table is shown. */
      tableContent: p.part("table", (b) => b.onMount(FocusTable({ shown: model.table.shown }))),
    };
  },
});
