// The cartesian chart's headless core: React Fuse's Root as an Effect UI component. Its model holds
// what the messages change: the active point, the keyboard's options, the entrance phase, each
// plot's measurement and the parts snapshot. Its parts carry the mounts and the attributes React
// Fuse's Root writes, and the wrapper in `chart.ts` draws them with Fuse's markup.
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";

import * as Point from "@elmeragroup/fuse-core/components/chart/active-point";
import { optionName } from "@elmeragroup/fuse-core/components/chart/chart-text";
import { CHART_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/chart-strings";
import { seriesLabel } from "@elmeragroup/fuse-core/components/chart/format/series-label";
import { optionBand } from "@elmeragroup/fuse-core/components/chart/layout/plot-frame";
import {
  keepSlot,
  seriesStepOf,
  slotStepOf,
  stepSlot,
} from "@elmeragroup/fuse-core/components/chart/layout/slot-window";
import type { SlotWindow } from "@elmeragroup/fuse-core/components/chart/layout/slot-window";
import { slotOf, slotX } from "@elmeragroup/fuse-core/components/chart/layout/x-domain";
import { chartPart } from "@elmeragroup/fuse-core/dom/chart/chart-part-marker";
import { samePlot } from "@elmeragroup/fuse-core/dom/chart/chart-plot-measure";
import { withinFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import {
  closedTooltip,
  focusLanded,
  gatedPoint,
  handedOff,
  highlightIndex,
  reentered,
  showedPage,
  steppedSlotTooltip,
  toggledTable,
  viewGate,
} from "./chart-core-steps";
import { withAxisSteps } from "./chart-derive";
import type { Derived } from "./chart-derive";
import { DrawPlot } from "./chart-draw-plot";
import { FocusTable, Measure } from "./chart-measure";
import { ChartCoreMessage, ChartCoreModel, ChartCoreProps, ChartEvents } from "./chart-model";
import type { SurfaceOption } from "./chart-model";
import { NO_PARTS, ROOT_OWNER } from "./chart-parts";
import { frameOf } from "./chart-place";
import { plotInteraction } from "./chart-spoken";
import { underStyle } from "./chart-style";
import { TrackTooltipDismissal } from "./chart-tooltip-dismissal";
import { TrackFigure } from "./chart-track-figure";
import { TrackPoint } from "./chart-track-point";

/** The model before any message. */
const initialModel: ChartCoreModel = {
  active: null,
  near: null,
  source: null,
  defaultActive: null,
  defaultPending: true,
  reported: null,
  pinned: false,
  dismissed: null,
  options: [],
  optionCount: 0,
  phase: "waiting",
  plots: {},
  parts: NO_PARTS,
  pointer: null,
  strokes: {},
  reduced: false,
  highlight: null,
  announcement: { text: "", count: 0 },
  table: { shown: false, page: null },
  tooltip: { held: null, openedBy: null, seen: false },
};

/** The active point as the chart draws it: its slot in the window, its series and what moved it. */
export type ActivePoint = {
  readonly slot: number | null;
  readonly near: number | null;
  readonly source: ChartCoreModel["source"];
};

const inWindow = (slot: number | null, window: SlotWindow | null): number | null =>
  slot !== null && window !== null && slot >= window.first && slot <= window.last ? slot : null;

/** The slot the mounted `defaultActiveX` names in the window, or null. */
const defaultSlotOf = (model: ChartCoreModel, derived: Derived): number | null =>
  model.defaultActive === null
    ? null
    : inWindow(slotOf(derived.model.domain, model.defaultActive), derived.model.window);

/**
 * Commits the mounted `defaultActiveX` as the active point once the window holds it, so later data
 * and windows carry it over as they carry any other active point.
 *
 * @param model - The core's model.
 * @param derived - The chart.
 * @returns The model, with the default active once it resolves.
 */
const settledDefault = (model: ChartCoreModel, derived: Derived): ChartCoreModel => {
  if (!model.defaultPending || model.active !== null) return model;
  const slot = defaultSlotOf(model, derived);
  if (slot === null) return model;
  return { ...model, active: slotX(derived.model.domain, slot), source: "default", defaultPending: false };
};

/** The key of the series at an index, or null for every series. */
const seriesKey = (derived: Derived, index: number | null): string | null =>
  index === null ? null : (derived.model.series[index]?.key ?? null);

/** The focused series' index, or -1 for every series. */
const focusIndex = (derived: Derived, focus: string | null): number =>
  focus === null ? -1 : derived.model.series.findIndex(({ key }) => key === focus);

/**
 * The series the active point names: the current option's focused series while the keyboard drives
 * it, or the model's nearest series. Both are found by key in the current model. A series that left
 * the config gives way to every series, as React Fuse's surface revises its option.
 */
const nearOf = (model: ChartCoreModel, derived: Derived): number | null => {
  const option = model.options.at(-1);
  const key = model.source !== "keyboard" || option === undefined ? model.near : option.focus;
  const index = focusIndex(derived, key);
  return index === -1 ? null : index;
};

/**
 * The active point: the model's, kept at its x in new data, or the `defaultActiveX` Root mounted
 * with until a pointer, a key or a press moves it.
 *
 * @param model - The core's model.
 * @param derived - The chart.
 * @returns The point.
 */
export const activePoint = (model: ChartCoreModel, derived: Derived): ActivePoint => {
  const { domain, window } = derived.model;
  const near = nearOf(model, derived);
  if (model.active !== null)
    return {
      slot: window === null ? null : inWindow(keepSlot(domain, window, model.active), window),
      near,
      source: model.source,
    };
  const defaultSlot = Point.defaultApplies(model, "pending") ? defaultSlotOf(model, derived) : null;
  if (defaultSlot !== null) return { slot: defaultSlot, near, source: "default" };
  return { slot: null, near, source: model.source };
};

/**
 * How the in-view gate holds the tooltip, as React Fuse's tooltip keeps it: a default point's popup
 * shows only while the surface is in view, so a chart below the fold, under `display: none` or
 * scrolled out of a panel paints none at the viewport's edge. The gate ends when a reader takes
 * over: a pointer pick, keyboard focus on the plot or a pin each changes the source.
 *
 * @param model - The core's model.
 * @param derived - The chart.
 * @returns `"none"` when no gate applies, or whether the gate keeps the popup `"shut"` or `"open"`.
 */
export const inViewGate = (model: ChartCoreModel, derived: Derived): "none" | "shut" | "open" =>
  viewGate(model, activePoint(model, derived).source);

/**
 * The point the tooltip shows: the active point, unless the in-view gate keeps its popup shut. The
 * crosshair and the active dots still draw the gated point.
 *
 * @param model - The core's model.
 * @param derived - The chart.
 * @returns The point.
 */
export const tooltipPoint = (model: ChartCoreModel, derived: Derived): ActivePoint =>
  gatedPoint(model, activePoint(model, derived));

const patched = (model: ChartCoreModel, derived: Derived, patch: Point.Patch | null): ChartCoreModel => {
  if (patch === null) return model;
  const active =
    patch.active === undefined
      ? model.active
      : patch.active === null
        ? null
        : slotX(derived.model.domain, patch.active);
  const near = patch.near === undefined ? model.near : seriesKey(derived, patch.near);
  return {
    ...model,
    active,
    ...Point.derive(model, patch),
    near,
    pinned: patch.pinned ?? model.pinned,
  };
};

/** The current option, or the entry option a first focus takes. */
const currentOption = (model: ChartCoreModel, derived: Derived): SurfaceOption => {
  const last = model.options.at(-1);
  if (last !== undefined) return last;
  const { domain, window } = derived.model;
  return {
    n: 0,
    x: slotX(domain, activePoint(model, derived).slot ?? window?.first ?? 0),
    focus: null,
    order: "slot-first",
    entry: true,
  };
};

/** The slot an option names, in the window. */
const optionSlot = (derived: Derived, option: Pick<SurfaceOption, "x">): number => {
  const { domain, window } = derived.model;
  return window === null ? 0 : keepSlot(domain, window, option.x);
};

/** What one step of `update` gives: the next model and the events it emits. */
type Stepped = { readonly model: ChartCoreModel; readonly events: readonly ChartEvents[] };

/**
 * Asks for another selected series, as React Fuse's Root's `select` does, and announces it.
 */
const select = (
  model: ChartCoreModel,
  props: ChartCoreProps,
  key: string | null,
  reason: "legend" | "plot" | "keyboard"
): Stepped => {
  if (key === props.selectedKey) return { model, events: [] };
  const { text } = props.derived;
  const words = CHART_STRINGS[text.locale];
  const spoken =
    key === null || !Object.hasOwn(text.config, key)
      ? words.selectionCleared
      : words.selected(seriesLabel(text, key).text);
  return {
    model: { ...model, announcement: { text: spoken, count: model.announcement.count + 1 } },
    events: [ChartEvents.RequestedSelectedKey({ key, reason })],
  };
};

/** A press on the plot selects a series under a LegendToggleGroup or changes the pin. */
const pressed = (model: ChartCoreModel, props: ChartCoreProps, slot: number, shown: boolean): Stepped => {
  const { derived } = props;
  const { slot: active, near } = activePoint(model, derived);
  const pin = { active, pinned: model.pinned };
  if (shown) return { model: patched(model, derived, Point.dismiss(pin)), events: [] };
  if (model.parts.toggleGroups > 0) {
    const key = seriesKey(derived, near);
    return select(model, props, key === props.selectedKey ? null : key, "plot");
  }
  const patch = Point.press(pin, slot, "plot");
  return { model: patched(model, derived, patch), events: [] };
};

/** A key on an option, as React Fuse's surface handles one. */
const pressedKey = (model: ChartCoreModel, props: ChartCoreProps, key: string): Stepped => {
  const { derived } = props;
  const window = derived.model.window;
  if (window === null) return { model, events: [] };
  const current = currentOption(model, derived);
  const slot = optionSlot(derived, current);
  const move = (change: Partial<Pick<SurfaceOption, "x" | "focus" | "order">>): Stepped => {
    const next = (n: number): SurfaceOption => ({ ...current, ...change, n, entry: false });
    const stepped = handedOff(model, current, next);
    const option = stepped.options.at(-1) ?? current;
    const index = focusIndex(derived, option.focus);
    return {
      model: patched(stepped, derived, Point.focus(optionSlot(derived, option), index)),
      events: [],
    };
  };
  const step = slotStepOf(derived.orientation, key);
  if (step !== undefined)
    return move({ x: slotX(derived.model.domain, stepSlot(window, slot, step)), order: "slot-first" });
  const seriesStep = seriesStepOf(derived.orientation, key);
  if (seriesStep !== undefined) {
    const count = derived.model.series.length;
    const from = focusIndex(derived, current.focus);
    const index = Math.max(-1, Math.min(count - 1, from + seriesStep));
    if (count <= 1 || index === from) return { model, events: [] };
    return move({
      focus: seriesKey(derived, index === -1 ? null : index),
      order: "series-first",
    });
  }
  if (key === "Enter" || key === " ") {
    if (model.parts.toggleGroups > 0) {
      const chosen = current.focus;
      return select(model, props, chosen === props.selectedKey ? null : chosen, "keyboard");
    }
    return {
      model: patched(model, derived, Point.togglePin(model, slot)),
      events: [],
    };
  }
  return { model, events: [] };
};

/** Focus entering the surface from outside shows the current option's slot. */
const focused = (model: ChartCoreModel, derived: Derived, within: boolean): ChartCoreModel => {
  if (within) return focusLanded(model);
  const current = currentOption(model, derived);
  const index = focusIndex(derived, current.focus);
  return patched(
    model.options.length === 0 ? { ...model, options: [current] } : model,
    derived,
    Point.focus(optionSlot(derived, current), index)
  );
};

/** Focus leaving the surface clears the keyboard's slot and hands entry to a new option. */
const blurred = (model: ChartCoreModel, derived: Derived, tapped: boolean): ChartCoreModel => {
  const current = currentOption(model, derived);
  const next = patched(model, derived, Point.blur(model, { tapped }));
  return reentered(next, (n) => ({ ...current, n, order: "slot-first", entry: true }));
};

/**
 * Commits the slots new data or a new window leaves the active point and the current option on, as
 * React Fuse's Root carries its active slot over and its surface revises the option. An x the
 * window still holds stays. Any other takes the slot the window falls back to, so a wider window
 * later keeps that slot. Data with no window clears the active point and the pin, and rows that
 * come back show none until a reader moves. The current option keeps its x, and a pending default
 * stays pending. A focused series that left the config leaves the option on every series, and the
 * active point names every series once its own has left.
 */
const rederived = (model: ChartCoreModel, derived: Derived): ChartCoreModel => {
  const { domain, window } = derived.model;
  if (window === null) return patched(model, derived, Point.empty(model));
  const kept = (x: SurfaceOption["x"]): SurfaceOption["x"] => {
    const slot = keepSlot(domain, window, x);
    return slotOf(domain, x) === slot ? x : slotX(domain, slot);
  };
  const active = model.active === null ? null : kept(model.active);
  const last = model.options.at(-1);
  const focus = last === undefined ? -1 : focusIndex(derived, last.focus);
  const option =
    last === undefined ? undefined : { ...last, x: kept(last.x), focus: focus === -1 ? null : last.focus };
  const revised =
    last !== undefined && option !== undefined && (option.x !== last.x || option.focus !== last.focus);
  const named = model.source === "keyboard" && option !== undefined ? option.focus : model.near;
  const near = focusIndex(derived, named) === -1 ? null : named;
  const carried =
    active === model.active && !revised && near === model.near
      ? model
      : {
          ...model,
          active,
          near,
          options: revised ? [...model.options.slice(0, -1), option] : model.options,
        };
  return settledDefault(carried, derived);
};

/** The active point an event reports, by slot and series key. */
const pointOf = (model: ChartCoreModel, derived: Derived) => {
  const { slot, near } = activePoint(model, derived);
  if (slot === null) return null;
  return { index: slot, key: seriesKey(derived, near) };
};

/**
 * The step for one message, with `ChangedActivePoint` added when the active point moved.
 */
const stepOf = (model: ChartCoreModel, props: ChartCoreProps, message: ChartCoreMessage): Stepped => {
  const { derived } = props;
  const plain = (next: ChartCoreModel): Stepped => ({ model: next, events: [] });
  switch (message._tag) {
    case "Measured": {
      const before = model.plots[message.owner];
      if (before !== undefined && samePlot(before, message.plot)) return plain(model);
      return plain({ ...model, plots: { ...model.plots, [message.owner]: message.plot } });
    }
    case "MeasuredStroke":
      return plain(
        model.strokes[message.line] === message.width
          ? model
          : { ...model, strokes: { ...model.strokes, [message.line]: message.width } }
      );
    case "ChangedParts":
      return plain({ ...model, parts: message.parts });
    case "Revealed":
      return plain(model.phase === "started" ? model : { ...model, phase: "started" });
    case "ChangedMotion":
      return plain(model.reduced === message.reduced ? model : { ...model, reduced: message.reduced });
    case "Highlighted":
      return plain(model.highlight === message.key ? model : { ...model, highlight: message.key });
    case "PointerMoved": {
      const pointer =
        model.pointer?.speed === message.speed && model.pointer.type === message.type
          ? model.pointer
          : { speed: message.speed, type: message.type };
      const tracked = pointer === model.pointer ? model : { ...model, pointer };
      return plain(patched(tracked, derived, Point.hover(model, message)));
    }
    case "PointerLeft": {
      const next = patched(model, derived, Point.leave(model));
      return plain(patched(next, derived, Point.reopen(next)));
    }
    case "Pressed":
      return pressed(model, props, message.slot, message.shown);
    case "PressedKey":
      return pressedKey(model, props, message.key);
    case "Focused":
      return plain(focused(model, derived, message.within));
    case "Blurred":
      return plain(blurred(model, derived, message.tapped));
    case "Dismissed": {
      const active = activePoint(model, derived).slot;
      const next = patched(model, derived, Point.dismiss({ active, pinned: model.pinned }));
      return plain(message.outside ? patched(next, derived, Point.reopen(next)) : next);
    }
    case "ClearedDismissal":
      return plain(patched(model, derived, Point.reopen(model)));
    case "PressedToggle":
      return select(model, props, message.key === props.selectedKey ? null : message.key, "legend");
    case "ToggledTable":
      return plain(toggledTable(model));
    case "ShowedPage":
      return plain(showedPage(model, message.key, message.status));
    case "ClosedTooltip":
      return plain(closedTooltip(model));
    case "SawSurface":
      return plain(
        model.tooltip.seen === message.seen
          ? model
          : { ...model, tooltip: { ...model.tooltip, seen: message.seen } }
      );
    case "Rederived":
      return plain(rederived(model, message.derived));
  }
};

const samePoint = (
  a: { readonly index: number; readonly key: string | null } | null,
  b: { readonly index: number; readonly key: string | null } | null
): boolean => a === b || (a !== null && b !== null && a.index === b.index && a.key === b.key);

/** The option element's attributes: its id, its name and the band it covers. */
export type OptionView = {
  readonly id: string;
  readonly current: boolean;
  readonly attributes: Readonly<Record<string, string | undefined>>;
};

/** The chart's id, from which its description, instructions, surface and options are named. */
const CHART_ID = "chart";

export const ChartCore = Html.component({
  name: "FuseChart",
  props: ChartCoreProps,
  model: ChartCoreModel,
  message: ChartCoreMessage,
  events: ChartEvents,
  restore: false,
}).make({
  init: ({ props }) => {
    const model = settledDefault({ ...initialModel, defaultActive: props.defaultActiveX }, props.derived);
    return { ...model, reported: pointOf(model, props.derived) };
  },
  update: ($, message) => {
    const { derived } = $.props;
    const stepped = stepOf($.model, $.props, message);
    const { events } = stepped;
    const model = steppedSlotTooltip(
      stepped.model,
      tooltipPoint($.model, derived),
      tooltipPoint(stepped.model, derived)
    );
    // The point is compared with the one last reported, so a new model or window that moved it
    // reports it on the `Rederived` the plot's mount sends.
    const after = pointOf(model, derived);
    if (samePoint(model.reported, after))
      return model === $.model && events.length === 0
        ? $.model
        : events.length === 0
          ? $.set(model)
          : $.set(model).emit(...events);
    return $.set({ ...model, reported: after }).emit(
      ...events,
      ChartEvents.ChangedActivePoint({ point: after })
    );
  },
  parts: (p, model) => {
    const props = p.props;
    // The scan reports each YAxis's step, so the parts draw on the domains that leave its labels room.
    const derived = withAxisSteps(props.derived, model.parts.axes);
    const id = p.id(CHART_ID);
    const point = activePoint(model, derived);
    const shown = tooltipPoint(model, derived);
    const { orientation, text } = derived;
    const strings = CHART_STRINGS[text.locale];
    const keys = Object.keys(derived.config);
    const selected =
      props.selectedKey !== null && Object.hasOwn(derived.config, props.selectedKey)
        ? props.selectedKey
        : null;
    const window = derived.model.window;
    const slots = window === null ? 0 : window.last - window.first + 1;
    const entering = derived.intro !== "none" && !model.reduced && model.phase === "waiting";
    const hasToggles = model.parts.toggleGroups > 0;
    const options = model.options.length === 0 ? [currentOption(model, derived)] : model.options;
    const stepped = model.options.length > 1 ? (model.options.at(-1)?.n ?? null) : null;
    const rootFrame = frameOf(derived, model.plots, ROOT_OWNER);
    const interaction = plotInteraction(id, rootFrame !== null && window !== null && !derived.model.empty);
    const optionViews = (): OptionView[] => {
      if (window === null || derived.model.empty) return [];
      const current = options.at(-1);
      return options.map((option) => {
        const slot = optionSlot(derived, option);
        const band = rootFrame === null ? undefined : optionBand(rootFrame, slot - window.first);
        const optionId = `${id}-option-${String(option.n)}`;
        const isCurrent = option === current;
        return {
          id: optionId,
          current: isCurrent,
          attributes: {
            id: optionId,
            role: "option",
            "aria-selected": "false",
            "data-slot": "chart-point",
            "data-focus-ring-control": "",
            // The option takes Tab from the first measured draw on, as React Fuse's does.
            tabindex: isCurrent && rootFrame !== null ? "0" : "-1",
            "aria-label": optionName(
              text,
              slot,
              focusIndex(derived, option.focus),
              option.order,
              Object.fromEntries(
                model.parts.bars
                  .filter((bar) => bar.emphasis.length > 0)
                  .map((bar) => [bar.key, { slots: bar.emphasis, label: bar.emphasisLabel ?? undefined }])
              )
            ),
            "aria-posinset": String(slot - window.first + 1),
            "aria-setsize": String(slots),
            "aria-describedby": option.entry ? interaction.describedBy : undefined,
            style: [
              `--chart-col:${String(slot - window.first + 1)}`,
              band === undefined ? "" : `;--chart-option-start:${String(band[0])}px`,
              band === undefined ? "" : `;--chart-option-size:${String(band[1] - band[0])}px`,
            ].join(""),
          },
        };
      });
    };
    return {
      id,
      derived,
      model,
      point,
      /** The point the tooltip shows, which the in-view gate may keep shut. */
      shown,
      selected,
      entering,
      hasToggles,
      slots,
      strings,
      optionViews,
      description: `${id}-description`,
      instructions: interaction.instructions,
      root: p.part("figure", (b) =>
        b
          .attrs({
            "data-slot": "chart",
            "data-orientation": orientation,
            "data-x-scale": derived.xScaleName,
            "data-selected": selected === null ? undefined : "",
            "aria-label": props.label,
            "aria-labelledby": props.labelledBy,
          })
          .forward((node) =>
            selected === null
              ? node
              : node.attr(
                  "style",
                  underStyle(`--chart-selected:${String(keys.indexOf(selected))}`, node.elementAttrs.style)
                )
          )
          .onMount(TrackFigure({ render: 0, plots: model.plots }))
      ),
      frame: p.part("div", (b) =>
        b.attrs({ ...chartPart("frame"), style: `--chart-slots:${String(slots)}` }).onMount(
          DrawPlot({
            chart: id,
            derived,
            parts: model.parts,
            plots: model.plots,
            strokes: model.strokes,
            phase: model.phase,
            reduced: model.reduced,
            active: point.slot,
            near: point.near,
            source: point.source,
            pinned: model.pinned,
            selected: selected === null ? null : keys.indexOf(selected),
            pointer: model.pointer,
            highlight: highlightIndex(keys, model.highlight),
            tooltipHeld: model.tooltip.held !== null,
            inViewGate: inViewGate(model, derived),
          })
        )
      ),
      plot: p.part("div", (b, owner: string) =>
        b
          .attrs({ "data-slot": "chart-plot", "data-skeleton-part": "chart-plot", "aria-hidden": "true" })
          .onMount(Measure({ owner, render: 0 }))
      ),
      surface: p.part("div", (b) =>
        b
          .attrs({
            id: `${id}-surface`,
            role: "listbox",
            ...interaction.surface,
            "data-slot": "chart-surface",
            "data-pinned": model.pinned ? "" : undefined,
            "aria-orientation": orientation === "vertical" ? "horizontal" : "vertical",
            "aria-label": props.labelledBy === undefined ? strings.surfaceName(props.label ?? "") : undefined,
            "aria-labelledby":
              props.labelledBy === undefined ? undefined : `${props.labelledBy} ${id}-surface-name`,
            "data-orientation": orientation,
            class: withinFocusRingClass,
          })
          .onMount(
            TrackPoint({
              chart: id,
              derived,
              plots: model.plots,
              active: point.slot,
              near: point.near,
              source: point.source,
              pinned: model.pinned,
              dismissed: model.dismissed,
              hasToggles,
              focus: stepped,
            })
          )
      ),
      status: p.part("div", (b) => b.attrs({ role: "status", "data-slot": "chart-status" })),
      /**
       * A legend toggle's behavior on its button: a press asks for its series, or for none when its
       * series is selected, and hovering or focusing it highlights its series.
       */
      toggle: p.part("button", (b, key: string) =>
        b
          .on("click", ChartCoreMessage.PressedToggle({ key }))
          .on("pointerenter", ChartCoreMessage.Highlighted({ key }))
          .on("pointerleave", ChartCoreMessage.Highlighted({ key: null }))
          .on("focus", ChartCoreMessage.Highlighted({ key }))
          .on("blur", ChartCoreMessage.Highlighted({ key: null }))
      ),
      /** The table's show and hide button. */
      tableToggle: p.part("button", (b) => b.on("click", ChartCoreMessage.ToggledTable())),
      /** A table page button: a press shows the page with this key and announces its status. */
      tablePage: p.part("button", (b, key: number, status: string) =>
        b.on("click", ChartCoreMessage.ShowedPage({ key, status }))
      ),
      /**
       * The tooltip's popup: a tap on a popup that scrolls under touch, which takes touch only while
       * it scrolls, dismisses the tooltip, as a tap beside the chart would. While the popup is open,
       * Escape and a press outside the figure dismiss it too.
       */
      tooltipPopup: p.part("div", (b) =>
        b
          .on("click", () =>
            model.pointer?.type === "touch" || model.pointer?.type === "pen"
              ? ChartCoreMessage.Dismissed({ outside: false })
              : undefined
          )
          .onMount(
            TrackTooltipDismissal({ open: shown.slot !== null }).pipe(
              Mount.map((outside) => ChartCoreMessage.Dismissed({ outside }))
            )
          )
      ),
      /** The table, which takes focus when the table is shown. */
      tableContent: p.part("table", (b) => b.onMount(FocusTable({ shown: model.table.shown }))),
    };
  },
});
