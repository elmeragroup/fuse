// The model steps every chart core takes alike, whatever its options and points hold: the keyboard
// option handoff, the table's toggle and paging, and the tooltip's hold. Each family's core calls
// them from its own `update`, so the cartesian, polar, scatter and live cores step these parts of
// their models the same way.

/** One keyboard option: its mount count, and whether it carries the description for an entry. */
type Option = { readonly n: number; readonly entry: boolean };

/** The part of a core's model that tracks its keyboard options. */
type Options = { readonly options: readonly Option[]; readonly optionCount: number };

/** A model's own option type. */
type OptionOf<M extends Options> = M["options"][number];

/**
 * A keyboard step that mounts a new option, as React Fuse's option handoff steps. Until focus lands
 * on the last step's option it stays on the first, so a key that comes in between keeps that one
 * rendered: dropping the focused option would blur the chart.
 *
 * @param model - The core's model.
 * @param current - The current option, which the model holds as its last.
 * @param next - Builds the new option from its mount count.
 * @returns The model with the held option and the new one.
 */
export const handedOff = <M extends Options>(
  model: M,
  current: OptionOf<M>,
  next: (n: number) => OptionOf<M>
): M => {
  const n = model.optionCount + 1;
  const held = model.options.length > 1 ? (model.options[0] ?? current) : current;
  return { ...model, options: [held, next(n)], optionCount: n };
};

/**
 * Focus that lands on the new option, after which the old one leaves.
 *
 * @param model - The core's model.
 * @returns The model with the last option alone.
 */
export const focusLanded = <M extends Options>(model: M): M =>
  model.options.length > 1 ? { ...model, options: model.options.slice(-1) } : model;

/**
 * Focus that leaves the surface: the next entry meets a new option that carries the description
 * again.
 *
 * @param model - The core's model.
 * @param entry - Builds the entry option from its mount count.
 * @returns The model with the entry option alone.
 */
export const reentered = <M extends Options>(model: M, entry: (n: number) => OptionOf<M>): M => {
  const n = model.optionCount + 1;
  return { ...model, options: [entry(n)], optionCount: n };
};

/** The part of a core's model that holds its table. */
type Table = {
  readonly table: { readonly shown: boolean; readonly page: number | null };
  readonly announcement: { readonly text: string; readonly count: number };
};

/**
 * The table's show and hide button, pressed.
 *
 * @param model - The core's model.
 * @returns The model with the table shown or hidden.
 */
export const toggledTable = <M extends Table>(model: M): M => ({
  ...model,
  table: { ...model.table, shown: !model.table.shown },
});

/**
 * A table page button, pressed: the table shows the page and the status announces it.
 *
 * @param model - The core's model.
 * @param page - The page's key.
 * @param status - The page's status sentence.
 * @returns The model on the page, with the announcement.
 */
export const showedPage = <M extends Table>(model: M, page: number, status: string): M => ({
  ...model,
  table: { ...model.table, page },
  announcement: { text: status, count: model.announcement.count + 1 },
});

/** The part of a core's model that holds the tooltip a pinned point keeps open. */
type Tooltip = { readonly tooltip: { readonly held: unknown } };

/** The part of a core's model that gates its tooltip on the surface's view. */
type Gated = { readonly pinned: boolean; readonly tooltip: { readonly seen: boolean } };

/**
 * How the in-view gate holds the tooltip, as React Fuse's Tooltip holds it: a default point's popup
 * shows only while the surface is in view. A reader that takes over or a pin ends the gate.
 *
 * @param model - The core's model.
 * @param source - What drives the active point.
 * @returns `"none"` when no gate applies, or whether the gate keeps the popup `"shut"` or `"open"`.
 */
export const viewGate = (model: Gated, source: string | null): "none" | "shut" | "open" =>
  source !== "default" || model.pinned ? "none" : model.tooltip.seen ? "open" : "shut";

/**
 * The point the tooltip shows: the active point, unless the in-view gate keeps its popup shut.
 *
 * @param model - The core's model.
 * @param point - The active point.
 * @returns The point, with no slot while the gate keeps the popup shut.
 */
export const gatedPoint = <P extends { readonly slot: number | null; readonly source: string | null }>(
  model: Gated,
  point: P
): P => (point.slot !== null && viewGate(model, point.source) === "shut" ? { ...point, slot: null } : point);

/** The part of a core's model that keeps its tooltip's lifecycle. */
type Lifecycle<Source, Held> = {
  readonly tooltip: { readonly held: Held | null; readonly openedBy: Source | null };
};

/**
 * The tooltip's lifecycle after a step, as React Fuse's tooltip keeps it: opening records what
 * opened the popup and drops a point a closing popup held, and closing holds the point it showed
 * until its fade ends.
 *
 * @param model - The core's model after the step.
 * @param shown - What the popup showed before the step, as it holds it, or null when it was shut.
 * @param opener - What drives the popup after the step, or null when it shuts.
 * @returns The model, the same object when the lifecycle stays.
 */
export const steppedTooltip = <Source, Held, M extends Lifecycle<Source, Held>>(
  model: M,
  shown: Held | null,
  opener: Source | null
): M => {
  const { tooltip } = model;
  if (opener !== null) {
    const openedBy = shown === null ? opener : (tooltip.openedBy ?? opener);
    return tooltip.held === null && tooltip.openedBy === openedBy
      ? model
      : { ...model, tooltip: { ...tooltip, held: null, openedBy } };
  }
  if (shown === null) return model;
  return { ...model, tooltip: { ...tooltip, held: shown, openedBy: null } };
};

/** A point on a slot: the cartesian and polar cores' active point. */
type SlotPoint<Source> = {
  readonly slot: number | null;
  readonly near: number | null;
  readonly source: Source;
};

/** The point a closing slot popup holds. */
type HeldSlot = { readonly slot: number; readonly near: number | null };

/**
 * The tooltip's lifecycle after a step between two slot points.
 *
 * @param model - The core's model after the step.
 * @param before - The point the tooltip showed before the step.
 * @param after - The point it shows after.
 * @returns The model, the same object when the lifecycle stays.
 */
export const steppedSlotTooltip = <Source, M extends Lifecycle<Source, HeldSlot>>(
  model: M,
  before: SlotPoint<Source>,
  after: SlotPoint<Source>
): M =>
  steppedTooltip(
    model,
    before.slot === null ? null : { slot: before.slot, near: before.near },
    after.slot === null ? null : after.source
  );

/**
 * The closing popup's fade, ended: the popup lets go of the point it held.
 *
 * @param model - The core's model.
 * @returns The model with no held point.
 */
export const closedTooltip = <M extends Tooltip>(model: M): M =>
  model.tooltip.held === null ? model : { ...model, tooltip: { ...model.tooltip, held: null } };

/**
 * The highlighted key's index among the keys a chart draws, or `null` when nothing is highlighted
 * or the key has left the data, so the draw dims nothing, as React Fuse's Root maps a missing key.
 *
 * @param keys - The keys the chart draws, in order.
 * @param key - The highlighted key, if any.
 * @returns The index, or `null`.
 */
export const highlightIndex = (keys: readonly string[], key: string | null): number | null => {
  const index = key === null ? -1 : keys.indexOf(key);
  return index === -1 ? null : index;
};
