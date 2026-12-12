// The polar chart's headless core: React Fuse's polar Root kernel as an Effect UI component, which
// PieChart, RadialChart, RadarChart and ClockChart share under their own model. Its model holds what
// the messages change: the active option, the keyboard's options, the entrance phase, the highlight
// and the announcement. Its parts carry the mounts and the attributes React Fuse's Root writes, and
// each family's wrapper draws them with Fuse's markup.
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";

import { stepOf, stepped } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import type { PolarModel } from "@elmeragroup/fuse-core/components/chart/chart-polar-model";
import { CHART_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/chart-strings";
import { POLAR_STRINGS } from "@elmeragroup/fuse-core/components/chart/format/polar-strings";
import { seriesLabel } from "@elmeragroup/fuse-core/components/chart/format/series-label";
import { OTHER_KEY } from "@elmeragroup/fuse-core/components/chart/layout/pie";
import { sweepBox } from "@elmeragroup/fuse-core/components/chart/layout/polar-angle";
import { withinFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import { FitCenter } from "./chart-center-fit";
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
import { LabelBox, LabelInk } from "./chart-label-ink";
import { FocusTable } from "./chart-measure";
import { plotInteraction } from "./chart-spoken";
import { styleOf, underStyle } from "./chart-style";
import { TrackTooltipOutsidePress } from "./chart-tooltip-dismissal";
import { DrawPolar } from "./polar-draw";
import { PolarCoreMessage, PolarCoreModel, PolarCoreProps, PolarEvents } from "./polar-model";
import type { PolarOption } from "./polar-model";
import { TrackPolarPoint } from "./polar-track-point";

/** The figure's slot per family, which the stylesheet and the density roles read. */
const SLOTS = {
  pie: "pie-chart",
  radial: "radial-chart",
  radar: "radar-chart",
  clock: "clock-chart",
} as const;

/** The chart's id, from which its description, instructions, surface and options are named. */
const CHART_ID = "polar";

/** What a default may name: a category, a spoke's name or a clock's instant. */
type DefaultActive = PolarCoreProps["defaultActive"];

/**
 * The option a family's default names in a model, or null while the model holds none. A pie's
 * default that names a folded category activates Other, the item that stands for its row, and a
 * clock's names the slot that holds its instant.
 *
 * @param polar - The family's model.
 * @param value - The default, read at mount.
 * @returns The option's index, or null.
 */
const defaultIndexOf = (polar: PolarModel, value: DefaultActive): number | null => {
  if (value === null) return null;
  const { drawing, keys } = polar;
  let index: number;
  if (drawing.kind === "clock") index = drawing.clock.slotOf(value);
  else {
    const key = String(value);
    index = keys.indexOf(key);
    if (index === -1 && drawing.kind === "pie" && drawing.pie.folds(key)) index = keys.indexOf(OTHER_KEY);
  }
  return index === -1 ? null : index;
};

/** The active option as the chart draws it: its index, its series and what moved it. */
export type PolarPoint = {
  readonly slot: number | null;
  readonly near: number | null;
  readonly source: PolarCoreModel["source"];
};

/**
 * The active option: the model's, kept on its index in new data while it exists and clamped to the
 * last otherwise, or the default's until a pointer, a key or a press moves it, as React Fuse's Root
 * clamps and applies its default in each commit. A keyboard focus on a series the new model lacks
 * falls back to every series.
 *
 * @param model - The core's model.
 * @param polar - The family's model.
 * @returns The point.
 */
export const activePoint = (model: PolarCoreModel, polar: PolarModel): PolarPoint => {
  const near =
    model.source === "keyboard" && model.near !== null && model.near >= polar.series ? null : model.near;
  if (model.defaultPending) {
    const slot = defaultIndexOf(polar, model.defaultActive);
    if (slot !== null) return { slot, near, source: "default" };
  }
  if (model.active === null || polar.count === 0) return { slot: null, near, source: model.source };
  return { slot: Math.min(model.active, polar.count - 1), near, source: model.source };
};

/**
 * How the in-view gate holds the tooltip, as the cartesian core keeps it: a default option's popup
 * shows only while the surface is in view. A reader that takes over ends the gate.
 *
 * @param model - The core's model.
 * @param polar - The family's model.
 * @returns `"none"` when no gate applies, or whether the gate keeps the popup `"shut"` or `"open"`.
 */
export const inViewGate = (model: PolarCoreModel, polar: PolarModel): "none" | "shut" | "open" =>
  viewGate(model, activePoint(model, polar).source);

/**
 * The option the tooltip shows: the active option, unless the in-view gate keeps its popup shut.
 *
 * @param model - The core's model.
 * @param polar - The family's model.
 * @returns The point.
 */
export const tooltipPoint = (model: PolarCoreModel, polar: PolarModel): PolarPoint =>
  gatedPoint(model, activePoint(model, polar));

/** What a change of the active option writes, as React Fuse's store patch. */
type Patch = {
  readonly active?: number | null;
  readonly source?: PolarCoreModel["source"];
  readonly near?: number | null;
  readonly pinned?: boolean;
  readonly dismissed?: number | null;
};

/**
 * Applies a patch as React Fuse's store does: a keyboard step or another option reopens a dismissed
 * tooltip, and the default stops applying once another source moves the option.
 */
/** How soon after the last hover step, in milliseconds, a step swaps the digits instead of rolling. */
const FAST_STEP_MS = 150;

const patched = (model: PolarCoreModel, polar: PolarModel, patch: Patch): PolarCoreModel => {
  const reopened =
    patch.source === "keyboard" ||
    (patch.active !== undefined && patch.active !== null && patch.active !== model.dismissed);
  const source = patch.source !== undefined ? patch.source : model.source;
  return {
    ...model,
    active: patch.active === undefined ? model.active : patch.active,
    source,
    // A keyboard focus the new model dropped falls back to every series.
    near: patch.near !== undefined ? patch.near : activePoint(model, polar).near,
    pinned: patch.pinned ?? model.pinned,
    defaultPending: model.defaultPending && source === model.source && patch.active === undefined,
    dismissed: patch.dismissed !== undefined ? patch.dismissed : reopened ? null : model.dismissed,
  };
};

/** Clears the active option and remembers it as dismissed, as Escape does. */
const dismissed = (model: PolarCoreModel, polar: PolarModel): PolarCoreModel => {
  const { slot } = activePoint(model, polar);
  if (slot === null && !model.pinned) return model;
  return patched(model, polar, { active: null, source: null, near: null, pinned: false, dismissed: slot });
};

/**
 * The current option, reconciled with the model: new data keeps it on its index while it exists and
 * the series focus while the series does, and while the default applies it names the default.
 */
const currentOption = (model: PolarCoreModel, polar: PolarModel): PolarOption => {
  const point = activePoint(model, polar);
  const last = model.options.at(-1);
  const last1 = Math.max(0, polar.count - 1);
  if (last === undefined)
    return {
      n: 0,
      index: Math.min(point.slot ?? 0, last1),
      focus: -1,
      order: "slot-first",
      entry: true,
    };
  const index = point.source === "default" && point.slot !== null ? point.slot : Math.min(last.index, last1);
  const focus = last.focus < polar.series ? last.focus : -1;
  return index === last.index && focus === last.focus ? last : { ...last, index, focus };
};

/** What one step of `update` gives: the next model and the events it emits. */
type Stepped = { readonly model: PolarCoreModel; readonly events: readonly PolarEvents[] };

/** The label a selection announces for a config key. */
const labelOf = (polar: PolarModel, key: string): string => {
  const { reader } = polar;
  const config = reader.kind === "items" ? reader.source.input.config : reader.known;
  return seriesLabel({ config }, key).text;
};

/** The locale the family's model reads. */
const localeOf = (polar: PolarModel) =>
  polar.reader.kind === "items" ? polar.reader.source.input.locale : polar.reader.context.locale;

/** Asks for another selected key, as React Fuse's Root's `select` does, and announces it. */
const select = (
  model: PolarCoreModel,
  props: PolarCoreProps,
  key: string | null,
  reason: "legend" | "plot" | "keyboard"
): Stepped => {
  if (key === props.selectedKey) return { model, events: [] };
  const words = CHART_STRINGS[localeOf(props.polar)];
  const spoken = key === null ? words.selectionCleared : words.selected(labelOf(props.polar, key));
  return {
    model: { ...model, announcement: { text: spoken, count: model.announcement.count + 1 } },
    events: [PolarEvents.RequestedSelectedKey({ key, reason })],
  };
};

/** A press on an option: it selects under a LegendToggleGroup, and otherwise toggles the pin. */
const pressed = (
  model: PolarCoreModel,
  props: PolarCoreProps,
  slot: number,
  focus: number,
  reason: "plot" | "keyboard"
): Stepped => {
  const { polar } = props;
  const key = polar.selectKey(slot, focus);
  // Under a LegendToggleGroup a press selects, and a radar's "all series" focus clears. Other names
  // no config key, so a press on it toggles the pin as it would with no group drawn.
  if (model.toggles && (key !== null || (polar.series > 0 && focus === -1)))
    return select(model, props, key === props.selectedKey ? null : key, reason);
  const point = activePoint(model, polar);
  if (model.pinned && point.slot === slot) return { model: dismissed(model, polar), events: [] };
  return {
    model: patched(model, polar, {
      active: slot,
      source: reason === "plot" ? "pointer" : "keyboard",
      pinned: true,
    }),
    events: [],
  };
};

/** A key on an option, as React Fuse's polar surface handles one. */
const pressedKey = (model: PolarCoreModel, props: PolarCoreProps, key: string): Stepped => {
  const { polar } = props;
  if (polar.empty || polar.count === 0) return { model, events: [] };
  const current = currentOption(model, polar);
  const move = (change: Partial<Pick<PolarOption, "index" | "focus" | "order">>): Stepped => {
    const moved = handedOff(model, current, (n): PolarOption => ({ ...current, ...change, n, entry: false }));
    const next = moved.options.at(-1) ?? current;
    return {
      model: patched(moved, polar, {
        active: next.index,
        source: "keyboard",
        near: next.focus === -1 ? null : next.focus,
      }),
      events: [],
    };
  };
  const step = stepOf(polar, key);
  if (step !== undefined) return move({ index: stepped(polar, current.index, step), order: "slot-first" });
  const page = key === "PageDown" ? 1 : key === "PageUp" ? -1 : 0;
  if (page !== 0 && polar.page !== null)
    return move({ index: polar.page(current.index, page), order: "slot-first" });
  const focusStep = polar.series > 0 ? (key === "ArrowDown" ? 1 : key === "ArrowUp" ? -1 : 0) : 0;
  if (focusStep !== 0) {
    const focus = Math.max(-1, Math.min(polar.series - 1, current.focus + focusStep));
    if (polar.series > 1 && focus !== current.focus) return move({ focus, order: "series-first" });
    return { model, events: [] };
  }
  if (key === "Enter" || key === " ") return pressed(model, props, current.index, current.focus, "keyboard");
  return { model, events: [] };
};

/** Focus entering the surface from outside shows the current option. */
const focused = (model: PolarCoreModel, polar: PolarModel, within: boolean): PolarCoreModel => {
  if (within) return focusLanded(model);
  const current = currentOption(model, polar);
  return patched(model.options.length === 0 ? { ...model, options: [current] } : model, polar, {
    active: current.index,
    source: "keyboard",
    near: current.focus === -1 ? null : current.focus,
  });
};

/** Focus leaving the surface clears the keyboard's option and hands entry to a new option. */
const blurred = (model: PolarCoreModel, polar: PolarModel, tapped: boolean): PolarCoreModel => {
  const current = currentOption(model, polar);
  let next = model;
  if (!tapped && (model.source === "keyboard" || model.pinned))
    next = patched(model, polar, { active: null, source: null, near: null, pinned: false });
  // Escape's dismissal lasts while the reader stays, so a pointer that comes to the same option
  // after focus leaves opens it.
  else if (model.dismissed !== null) next = patched(model, polar, { dismissed: null });
  return reentered(next, (n) => ({ ...current, n, order: "slot-first", entry: true }));
};

/** The step for one message. */
const stepOfMessage = (model: PolarCoreModel, props: PolarCoreProps, message: PolarCoreMessage): Stepped => {
  const { polar } = props;
  const plain = (next: PolarCoreModel): Stepped => ({ model: next, events: [] });
  switch (message._tag) {
    case "Drew":
      return plain(model.phase === "started" ? model : { ...model, phase: "started" });
    case "Measured":
      return plain(model.measured ? model : { ...model, measured: true });
    case "ChangedMotion":
      return plain(model.reduced === message.reduced ? model : { ...model, reduced: message.reduced });
    case "ChangedToggles":
      return plain(model.toggles === message.present ? model : { ...model, toggles: message.present });
    case "ChangedEmphasis":
      return plain({ ...model, emphasis: message.emphasis });
    case "Highlighted":
      return plain(model.highlight === message.key ? model : { ...model, highlight: message.key });
    case "PointerMoved": {
      const pointer =
        model.pointer?.speed === message.speed && model.pointer.type === message.type
          ? model.pointer
          : { speed: message.speed, type: message.type };
      const tracked = pointer === model.pointer ? model : { ...model, pointer };
      if (model.pinned) return plain(tracked);
      if (message.slot === null)
        return plain(
          model.source === "pointer"
            ? patched(tracked, polar, { active: null, source: null, near: null })
            : tracked
        );
      if (model.dismissed === message.slot) return plain(tracked);
      if (message.slot === activePoint(model, polar).slot)
        return plain(
          patched(tracked, polar, { active: message.slot, source: "pointer", near: message.near })
        );
      // A hover step that lands soon after the last one is a fast scrub, whose digits swap at once.
      const fast = model.hoverAt !== null && message.at - model.hoverAt < FAST_STEP_MS;
      return plain(
        patched({ ...tracked, hoverAt: message.at, snaps: fast ? model.snaps + 1 : model.snaps }, polar, {
          active: message.slot,
          source: "pointer",
          near: message.near,
        })
      );
    }
    case "PointerLeft": {
      let next = model;
      if (model.source === "pointer" && !model.pinned)
        next = patched(next, polar, { active: null, source: null, near: null });
      if (next.dismissed !== null) next = patched(next, polar, { dismissed: null });
      return plain(next);
    }
    case "Pressed":
      return pressed(model, props, message.slot, message.focus, message.reason);
    case "PressedKey": {
      const stepped = pressedKey(model, props, message.key);
      // A key step swaps the digits at once.
      return activePoint(stepped.model, polar).slot === activePoint(model, polar).slot
        ? stepped
        : { ...stepped, model: { ...stepped.model, snaps: stepped.model.snaps + 1 } };
    }
    case "Focused":
      return plain(focused(model, polar, message.within));
    case "Blurred":
      return plain(blurred(model, polar, message.tapped));
    case "Dismissed":
      return plain(dismissed(model, polar));
    case "ClearedDismissal":
      return plain(model.dismissed === null ? model : patched(model, polar, { dismissed: null }));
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
  }
};

/** The option element's attributes: its id and its name. */
export type PolarOptionView = {
  readonly id: string;
  readonly attributes: Readonly<Record<string, string | undefined>>;
};

export const PolarCore = Html.component({
  name: "FusePolarChart",
  props: PolarCoreProps,
  model: PolarCoreModel,
  message: PolarCoreMessage,
  events: PolarEvents,
  restore: false,
}).make({
  init: ({ props }) => ({
    active: null,
    near: null,
    source: null,
    defaultActive: props.defaultActive,
    defaultPending: true,
    pinned: false,
    dismissed: null,
    options: [],
    optionCount: 0,
    phase: "waiting",
    measured: false,
    pointer: null,
    hoverAt: null,
    snaps: 0,
    reduced: false,
    toggles: false,
    emphasis: {},
    highlight: null,
    announcement: { text: "", count: 0 },
    table: { shown: false, page: null },
    tooltip: { held: null, openedBy: null, seen: false },
  }),
  update: ($, message) => {
    const { polar } = $.props;
    const { model, events } = stepOfMessage($.model, $.props, message);
    const next = steppedSlotTooltip(model, tooltipPoint($.model, polar), tooltipPoint(model, polar));
    if (next === $.model && events.length === 0) return $.model;
    return events.length === 0 ? $.set(next) : $.set(next).emit(...events);
  },
  parts: (p, model) => {
    const props = p.props;
    const { polar } = props;
    const id = p.id(CHART_ID);
    const point = activePoint(model, polar);
    const shown = tooltipPoint(model, polar);
    const locale = localeOf(polar);
    const strings = CHART_STRINGS[locale];
    const selected =
      props.selectedKey !== null && polar.selectable.includes(props.selectedKey) ? props.selectedKey : null;
    const box = sweepBox(polar.sweep);
    const width = box.right - box.left;
    const height = box.bottom - box.top;
    const listed = !polar.empty && polar.count > 0;
    const interaction = plotInteraction(id, model.measured && listed);
    const options = model.options.length === 0 ? [currentOption(model, polar)] : model.options;
    const current = currentOption(model, polar);
    const stepped = model.options.length > 1 ? (model.options.at(-1)?.n ?? null) : null;
    const optionViews = (): PolarOptionView[] => {
      if (!listed) return [];
      const shown = options.map((option, place) => (place === options.length - 1 ? current : option));
      return shown.map((option) => {
        const optionId = `${id}-option-${String(option.n)}`;
        return {
          id: optionId,
          attributes: {
            id: optionId,
            role: "option",
            // A plot option is never selected. Without aria-selected, Chromium reports the focused
            // option as selected.
            "aria-selected": "false",
            "data-slot": "chart-point",
            "data-focus-ring-control": "",
            // The option takes Tab once the frame's mount has measured the cell, as React Fuse's
            // takes it once Root's draw gate opens.
            tabindex: option === current && model.measured ? "0" : "-1",
            "aria-label": polar.optionName(option.index, option.focus, option.order, model.emphasis),
            "aria-posinset": String(option.index + 1),
            "aria-setsize": String(polar.count),
            "aria-describedby": option.entry ? interaction.describedBy : undefined,
          },
        };
      });
    };
    const instructions =
      polar.instructions === "polar"
        ? strings.instructionsPolar
        : polar.instructions === "clock"
          ? POLAR_STRINGS[locale].instructionsClock
          : strings.instructionsCartesian;
    return {
      id,
      polar,
      model,
      point,
      /** The option the tooltip shows, which the in-view gate may keep shut. */
      shown,
      selected,
      strings,
      locale,
      /** Whether the surface draws: the chart holds an option that draws. */
      listed,
      optionViews,
      description: `${id}-description`,
      descriptionText: props.description ?? polar.description,
      instructions: interaction.instructions,
      instructionsText: instructions,
      box,
      root: p.part("figure", (b) =>
        b.attrs({
          "data-slot": SLOTS[polar.family],
          "data-polar": "",
          "data-selected": selected === null ? undefined : "",
          "data-drawn": model.phase === "started" ? "" : undefined,
          "aria-label": props.label,
          "aria-labelledby": props.labelledBy,
        })
      ),
      /**
       * The frame, which keeps the aspect every layer takes and carries the place of the selected
       * key, and the mount that runs the Root's runtime over the parts inside it.
       */
      frame: p.part("div", (b) =>
        b
          .attr("data-slot", "chart-polar-frame")
          .forward((node) =>
            node.attr(
              "style",
              underStyle(
                styleOf([
                  ["--chart-selected", selected === null ? undefined : polar.selectable.indexOf(selected)],
                  ["--chart-polar-aspect", `${String(width)} / ${String(height)}`],
                ]),
                node.elementAttrs.style
              )
            )
          )
          .onMount(
            DrawPolar({
              polar,
              intro: props.intro,
              reduced: model.reduced,
              phase: model.phase,
              active: point.slot,
              near: point.near,
              source: point.source,
              pinned: model.pinned,
              highlight: highlightIndex(polar.selectable, model.highlight),
              speed: model.pointer?.speed ?? 0,
              chart: id,
              tooltip: shown.slot,
              tooltipNear: shown.near,
              held: model.tooltip.held !== null,
              gate: inViewGate(model, polar),
              labelledBy: props.labelledBy,
            })
          )
      ),
      surface: p.part("div", (b) =>
        b
          .attrs({
            id: `${id}-surface`,
            role: "listbox",
            ...interaction.surface,
            "data-slot": "chart-surface",
            "data-pinned": model.pinned ? "" : undefined,
            "aria-orientation": polar.orientation,
            "aria-label": props.labelledBy === undefined ? strings.surfaceName(props.label ?? "") : undefined,
            "aria-labelledby":
              props.labelledBy === undefined ? undefined : `${props.labelledBy} ${id}-surface-name`,
            class: withinFocusRingClass,
          })
          .onMount(
            TrackPolarPoint({
              chart: id,
              polar,
              active: point.slot,
              near: point.near,
              source: point.source,
              pinned: model.pinned,
              dismissed: model.dismissed,
              focusSeries: current.focus,
              focus: stepped,
            })
          )
      ),
      status: p.part("div", (b) => b.attrs({ role: "status", "data-slot": "chart-status" })),
      /** A layer of labels on rays, whose measure writes each label's ink. */
      labelInk: p.part("div", (b) => b.onMount(LabelInk())),
      labelBox: p.part("div", (b) => b.onMount(LabelBox())),
      /** The center's hole, whose fit guard drops lines that overflow it. */
      hole: p.part("div", (b) => b.attr("data-part", "hole").onMount(FitCenter())),
      /**
       * A legend toggle's behavior on its button: a press asks for its key, or for none when its key
       * is selected, and hovering or focusing it highlights its key.
       */
      toggle: p.part("button", (b, key: string) =>
        b
          .on("click", PolarCoreMessage.PressedToggle({ key }))
          .on("pointerenter", PolarCoreMessage.Highlighted({ key }))
          .on("pointerleave", PolarCoreMessage.Highlighted({ key: null }))
          .on("focus", PolarCoreMessage.Highlighted({ key }))
          .on("blur", PolarCoreMessage.Highlighted({ key: null }))
      ),
      /** The table's show and hide button. */
      tableToggle: p.part("button", (b) => b.on("click", PolarCoreMessage.ToggledTable())),
      /** A table page button: a press shows the page with this key and announces its status. */
      tablePage: p.part("button", (b, key: number, status: string) =>
        b.on("click", PolarCoreMessage.ShowedPage({ key, status }))
      ),
      /**
       * The tooltip's popup: a tap on a popup that scrolls under touch dismisses the tooltip, and so
       * does a press outside the figure while the popup is open.
       */
      tooltipPopup: p.part("div", (b) =>
        b
          .on("click", () =>
            model.pointer?.type === "touch" || model.pointer?.type === "pen"
              ? PolarCoreMessage.Dismissed()
              : undefined
          )
          .onMount(
            TrackTooltipOutsidePress({ open: shown.slot !== null }).pipe(
              Mount.map(() => PolarCoreMessage.Dismissed())
            )
          )
      ),
      /** The table, which takes focus when the table is shown. */
      tableContent: p.part("table", (b) => b.onMount(FocusTable({ shown: model.table.shown }))),
    };
  },
});
