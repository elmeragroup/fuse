/**
 * DataTableFilter's State, its intents and the reducer that applies them. It is pure: every rule of
 * React Fuse's Root that changes what the filter holds, an editor's draft, the ghost chip, the
 * overlays' queries and which overlay is open, runs here, so a test reads it through `update`.
 */
import * as Equal from "effect/Equal";
import * as Schema from "effect/Schema";
import * as UiSchema from "effect/ui/UiSchema";

import {
  changeDraftOperator,
  draftFor,
  draftWrite,
  followFilter as draftDecision,
} from "@elmeragroup/fuse-core/components/data-table-filter/editor-draft";
import type { EditorDraft } from "@elmeragroup/fuse-core/components/data-table-filter/editor-draft";
import {
  ghostAfterWrite,
  refillGhost,
} from "@elmeragroup/fuse-core/components/data-table-filter/filter-chips";
import { firstOperator } from "@elmeragroup/fuse-core/components/data-table-filter/filter-fields";
import {
  findFilter,
  heldAfterWrite,
  isFilterValue,
  isToggleOn,
  OPERATORS,
  removeFilter,
  sameFilters,
  setFilterOperator,
  setFilterValues,
  setOptionValues,
  toggleBoolean,
  toggleOption,
} from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import type {
  DataTableFilterEntry,
  FilterKind,
  FilterOperator,
  FilterValue,
} from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import { parseColumnFilters } from "@elmeragroup/fuse-core/components/data-table-filter/filter-parse";
import { isListField, pickedValues } from "@elmeragroup/fuse-core/components/data-table-filter/option-list";

import { withDecodingDefault } from "./decoding-default";
import { fieldOf } from "./filter-fields";
import type { Field, Fields } from "./filter-fields";

/** One filter value, parsed through core's filter model. */
const FilterValueSchema = Schema.declare<FilterValue>(isFilterValue, { expected: "a Fuse filter value" });

/** One applied filter: the field id and its value, TanStack's `columnFilters` entry. */
export const FilterEntry = Schema.Struct({ id: Schema.String, value: FilterValueSchema });

/** An applied filter, core's `DataTableFilterEntry`. */
export type FilterEntry = typeof FilterEntry.Type;

const OPERATOR_NAMES: ReadonlySet<unknown> = new Set(Object.values(OPERATORS).flatMap(Object.keys));

/** An operator of any kind. */
const Operator = Schema.declare<FilterOperator>(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- the schema's guard reads untyped input
  (input: unknown): input is FilterOperator => OPERATOR_NAMES.has(input),
  { expected: "a Fuse filter operator" }
);

/** A number field's known range, lowest then highest. */
const Range = Schema.Tuple([Schema.Finite, Schema.Finite]);

/**
 * A text, number or date editor's operator and values until they settle, one value per position,
 * whether the user edited them, the number field's range when the editor drew it, which a new range
 * across the whole of it reads as no filter, the position the user edited last, which a reversed
 * range marks invalid, and the applied filter the draft started from, `null` for none. A draft
 * whose field's filter has since changed to a value it does not say is gone, as React Fuse's editor
 * follows its filter.
 */
export const Draft = Schema.Struct({
  operator: Operator,
  values: Schema.Array(Schema.Union([Schema.String, Schema.Finite])),
  edited: Schema.Boolean,
  range: withDecodingDefault(Schema.NullOr(Range), null),
  lastEdited: withDecodingDefault(Schema.Natural, 1),
  seen: withDecodingDefault(Schema.NullOr(FilterValueSchema), null),
});

/** An editor's draft. */
export type Draft = typeof Draft.Type;

/** A chip whose editor emptied it while its value popover stays open: its value and its place. */
export const Ghost = Schema.Struct({ value: FilterValueSchema, index: Schema.Natural });

/** A ghost chip. */
export type Ghost = typeof Ghost.Type;

/**
 * The view that draws an open overlay, by the `key` it has in `DataTableFilter.view`, or `null` for
 * an overlay no view is named for, such as one a view without a `key` opened.
 */
const OverlayView = withDecodingDefault(Schema.NullOr(Schema.String), null);

/**
 * The add menu, with its field search, whether it came back from a field's editor, whose Back puts
 * focus in the search again, and whether the search's text is then selected, after Back from a
 * drill `EditRequested` opened.
 */
const AddOpen = Schema.Struct({
  kind: Schema.Literal("add"),
  view: OverlayView,
  query: withDecodingDefault(Schema.String, ""),
  fromEditor: withDecodingDefault(Schema.Boolean, false),
  selectQuery: withDecodingDefault(Schema.Boolean, false),
});

/**
 * A list's values in the order it showed them as it opened, the pinned ones and the rest, or `null`
 * until its view sends them with `ListOrderTaken`.
 */
const ListOrder = withDecodingDefault(
  Schema.NullOr(Schema.Struct({ pinned: Schema.Array(Schema.String), rest: Schema.Array(Schema.String) })),
  null
);

/**
 * The multi-value operator a write last found on the open list's filter, which the next growth from
 * one value takes, or `null` for none. Closing the list drops it.
 */
const Held = withDecodingDefault(Schema.NullOr(Operator), null);

/**
 * The add menu at one field: an option, multi-option or boolean field's value submenu, or a text,
 * number or date field's editor in place of the field list. It keeps the menu's search for Back,
 * the values picked as the list opened and the list's order then, the list's own search, the
 * editor's draft, whether the editor's operator list is open, whether a Back puts the field's
 * name in the search, as after `EditRequested`, and the operator the list holds, as `Held` says.
 */
const FieldOpen = Schema.Struct({
  kind: Schema.Literal("field"),
  fieldId: Schema.String,
  view: OverlayView,
  operatorOpen: Schema.Boolean,
  query: withDecodingDefault(Schema.String, ""),
  origin: withDecodingDefault(Schema.Literals(["list", "edit"]), "list"),
  pinned: withDecodingDefault(Schema.Array(Schema.String), []),
  order: ListOrder,
  valueQuery: withDecodingDefault(Schema.String, ""),
  draft: withDecodingDefault(Schema.NullOr(Draft), null),
  held: Held,
});

/**
 * A chip's value popover: its field, the values picked as its list opened and the list's order
 * then, the list's search, the editor's draft, whether the editor's operator list is open, the
 * operator the list holds, as `Held` says, the ghost chip while its editor has emptied it, and how
 * many times code has asked for the open chip again, each of which reveals it.
 */
const ChipOpen = Schema.Struct({
  kind: Schema.Literal("chip"),
  fieldId: Schema.String,
  view: OverlayView,
  operatorOpen: Schema.Boolean,
  pinned: withDecodingDefault(Schema.Array(Schema.String), []),
  order: ListOrder,
  valueQuery: withDecodingDefault(Schema.String, ""),
  draft: withDecodingDefault(Schema.NullOr(Draft), null),
  held: Held,
  ghost: withDecodingDefault(Schema.NullOr(Ghost), null),
  reveal: withDecodingDefault(Schema.Int, 0),
});

/** A chip's operator list. */
const ChipOperatorOpen = Schema.Struct({
  kind: Schema.Literal("chipOperator"),
  fieldId: Schema.String,
  view: OverlayView,
});

/**
 * Which overlay of the filter is open, with what the user is doing in it: the add menu, the add
 * menu at a field, a chip's value popover, a chip's operator list, or none. Every key but `kind`,
 * `fieldId` and `operatorOpen` decodes to its default when left out.
 *
 * `view` is the `key` of the view that draws the overlay, for two views over one state. A view draws
 * it only when `view` is its own `key` or `null`. It decodes to `null` when left out.
 */
export const Open = Schema.NullOr(Schema.Union([AddOpen, FieldOpen, ChipOpen, ChipOperatorOpen]));

/** Which overlay of the filter is open. */
export type Open = typeof Open.Type;

/** An open editor's session: the add menu at a field, or a chip's value popover. */
type Session = Extract<NonNullable<Open>, { readonly kind: "field" | "chip" }>;

/** The `key` of the view an overlay is asked to open in. Left out, no view is named. */
const RequestedView = Schema.optional(Schema.String);

/**
 * The overlay a view asks to open, by kind and field, or `null` to close every one. `update` keeps
 * what the user does in an overlay that stays open, and starts afresh in one that opens. `view` is
 * the `key` of the view that asks, which a view with no `key` leaves out.
 */
export const OpenRequest = Schema.NullOr(
  Schema.Union([
    Schema.Struct({ kind: Schema.Literal("add"), view: RequestedView }),
    Schema.Struct({
      kind: Schema.Literal("field"),
      fieldId: Schema.String,
      operatorOpen: Schema.Boolean,
      view: RequestedView,
    }),
    Schema.Struct({
      kind: Schema.Literal("chip"),
      fieldId: Schema.String,
      operatorOpen: Schema.Boolean,
      view: RequestedView,
    }),
    Schema.Struct({ kind: Schema.Literal("chipOperator"), fieldId: Schema.String, view: RequestedView }),
  ])
);

/** An overlay a view asks to open. */
export type OpenRequest = typeof OpenRequest.Type;

/**
 * The filter's state in the consumer's model: the applied `filters`, in chip order, and which
 * overlay is `open`, with what the user does in it. Make the first one with `makeState`. A later
 * release adds its fields as optional keys that decode to a default, so a model saved against this
 * one still decodes.
 */
export const State = Schema.Struct({ filters: Schema.Array(FilterEntry), open: Open });

/** The filter's state. */
export type State = typeof State.Type;

/**
 * The filter's first state.
 *
 * @template Row - The table's row type.
 * @param map - The fields.
 * @param filters - The filters applied at first, such as a toggle that starts on, or a list restored
 * from a URL. It keeps the first entry per field, of a field the map owns, with a value the field
 * admits. None when left out.
 * @returns The state, with no overlay open.
 */
export const makeState = <Row>(map: Fields<Row>, filters: ReadonlyArray<FilterEntry> = []): State => ({
  filters: parseColumnFilters(filters, map),
  open: null,
});

/** How a draft change ends: it stays a draft, it settles, or it settles and the overlay closes. */
const Commit = Schema.Literals(["none", "settle", "close"]);

/**
 * What the filter's parts send through `toMsg`, and what `update` applies.
 *
 * - `BooleanPicked`: a pick of `true` or `false` on a boolean field. On a toggle, `true` turns it
 *   on, or off when it is on, and `false` changes nothing. On another boolean field, a pick of the
 *   applied value removes the filter, and the other value replaces it.
 * - `OptionToggled`: a tick on an option or multi-option value, or a boolean field's `"true"` or
 *   `"false"`. The operator follows the value count. In a field's open list, a value ticked after
 *   the list left the filter one brings back the operator the filter had, such as `includesAllOf`.
 * - `OptionsSet`: an option or multi-option field's values in one write, as Select all writes them.
 *   The operator follows their count as a tick's does.
 * - `ValuesCleared`: Clear all in a value list's footer, which removes that field's filter only.
 * - `OperatorChanged`: a pick in a chip's operator list. `upper` is a number field's known highest
 *   value, which a change to a range takes as its end. It closes the list.
 * - `DraftChanged`: a text, number or date editor's operator and values as the user edits them,
 *   with the number field's known `range` and the `position` the user edited. `commit` settles the draft too, or settles it and closes
 *   the overlay, as a date preset does. `none` when left out.
 * - `DraftOperatorChanged`: a pick in an editor's operator list. It converts the draft to the
 *   operator's shape, with the number field's known `range`, settles it and closes the list.
 * - `DraftSettled`: the editor applies its draft, after a typing pause or on Enter, a blur or Back,
 *   and closes its overlay when `close` says so.
 * - `Removed`: a chip's Remove, which also ends that field's editor without applying its draft.
 * - `Discarded`: a press starts on a chip's Remove, or on Clear with `null`. It ends the editors it
 *   is about to remove without applying their drafts, before the press blurs them, so the removal
 *   is the one write, and a press that slides off before its click keeps the applied filter. The
 *   bar also sends it on the render that stops drawing the chip of an open value popover or
 *   operator list, such as one whose filter a host dropped, so the filter coming back does not
 *   reopen it.
 * - `Cleared`: Clear, which ends every editor without applying its draft.
 * - `OpenChanged`: an overlay opens or closes. Leaving an editor applies its draft. A request for the
 *   open editor with another `view` moves it there, with its draft. A view sends one when the view
 *   that `open` names has left the page or is hidden, and when several views would draw an overlay
 *   that names none.
 * - `QueryChanged`: the add menu's field search.
 * - `ValueQueryChanged`: a value list's search.
 * - `FilterShown`: the applied filter an open editor drew, `null` for none, which its view sends
 *   when that filter is not the one its draft started from, or when it is back in a ghost's place.
 *   The draft stays or goes against it, as React Fuse's editor checks its draft against each filter
 *   it renders, so a host that replaces the filter and then restores the first one before the next
 *   intent cannot bring the draft back. A filter ends the ghost, so one the host then drops takes
 *   its popover with it.
 * - `ListOrderTaken`: the order an open value list showed its values in as it mounted, its pinned
 *   values and the rest, which its view sends once, so a change to the counts or to the options'
 *   order moves no row while the list stays open, as React Fuse's list takes its order once. The
 *   first one for the open list counts.
 * - `EditRequested`: opens a field's editor from code, as React Fuse's `actions.edit`: the chip's
 *   value popover when the field has a chip, else the add menu at a text, number or date field.
 *   `view` is the `key` of the view it opens in. Left out, it opens in the view whose overlay is
 *   open, else in the first of the state's views in the page that is not hidden with
 *   `display: none`. A press on a button outside the filter can close the open overlay before the
 *   button's message arrives, and the editor then opens in that first view.
 */
export const Intent = UiSchema.TaggedEnum({
  BooleanPicked: { fieldId: Schema.String, picked: Schema.Boolean },
  OptionToggled: { fieldId: Schema.String, value: Schema.String },
  OptionsSet: { fieldId: Schema.String, values: Schema.Array(Schema.String) },
  ValuesCleared: { fieldId: Schema.String },
  OperatorChanged: { fieldId: Schema.String, operator: Operator, upper: Schema.optional(Schema.Finite) },
  DraftChanged: {
    operator: Operator,
    values: Schema.Array(Schema.Union([Schema.String, Schema.Finite])),
    range: Schema.optional(Range),
    position: Schema.optional(Schema.Natural),
    commit: Schema.optional(Commit),
  },
  DraftOperatorChanged: { operator: Operator, range: Schema.optional(Range) },
  DraftSettled: { close: Schema.Boolean },
  Removed: { fieldId: Schema.String },
  Discarded: { fieldId: Schema.NullOr(Schema.String) },
  Cleared: {},
  OpenChanged: { open: OpenRequest },
  QueryChanged: { query: Schema.String },
  ValueQueryChanged: { query: Schema.String },
  FilterShown: { fieldId: Schema.String, value: Schema.NullOr(FilterValueSchema) },
  ListOrderTaken: {
    fieldId: Schema.String,
    pinned: Schema.Array(Schema.String),
    rest: Schema.Array(Schema.String),
  },
  EditRequested: { fieldId: Schema.String, view: RequestedView },
});

/** One of the filter's intents. */
export type Intent = typeof Intent.Type;

/** The state `update` returns, and whether the filters changed. */
export type Updated = {
  readonly state: State;
  /**
   * Whether the filters changed by value. Send the table `FiltersApplied` then. Opening an overlay,
   * typing a draft or a pick that changes nothing leaves it `false`, so the page stays.
   */
  readonly applied: boolean;
};

/**
 * Whether the view with this `key` draws the open overlay.
 *
 * @param open - The open overlay.
 * @param view - The view's `key`, if it has one.
 * @returns Whether the overlay names the view, or names none.
 */
export const isDrawnBy = (open: NonNullable<Open>, view: string | undefined): boolean =>
  open.view === null || open.view === view;

/**
 * The request that moves an open overlay to a view as it is.
 *
 * @param open - The open overlay.
 * @param view - The `key` of the view it moves to, or `undefined` for one without a `key`.
 * @returns The request.
 */
export const movedTo = (open: NonNullable<Open>, view: string | undefined): OpenRequest => {
  switch (open.kind) {
    case "add":
      return { kind: open.kind, view };
    case "chipOperator":
      return { kind: open.kind, fieldId: open.fieldId, view };
    case "field":
    case "chip":
      return { kind: open.kind, fieldId: open.fieldId, operatorOpen: open.operatorOpen, view };
  }
};

/** Whether an open overlay is an editor's session. */
const isSession = (open: Open): open is Session => open?.kind === "field" || open?.kind === "chip";

const followFilter = (
  kind: FilterKind,
  draft: Draft | null,
  applied: FilterValue | undefined
): Draft | null => {
  if (draft === null) return null;
  switch (draftDecision(kind, draft, draft.seen ?? undefined, applied)) {
    case "filterUnchanged":
      return draft;
    case "draftMatches":
      return { ...draft, seen: applied ?? null };
    case "replaceDraft":
      return null;
  }
};

/** An editor's session with its draft checked against `filters`, the same object when it stays. */
const followFilters = <Row, S extends Session>(
  map: Fields<Row>,
  open: S,
  filters: ReadonlyArray<DataTableFilterEntry>
): S => {
  if (open.draft === null) return open;
  const field = fieldOf(map, open.fieldId);
  const draft =
    field === undefined ? null : followFilter(field.kind, open.draft, findFilter(filters, open.fieldId));
  return draft === open.draft ? open : { ...open, draft };
};

/**
 * Whether a chip's overlay, its value popover or its operator list, has no chip to stand on after a
 * host wrote the filters outside `update`. A chip shows while its filter does, or while a ghost of
 * the field's kind keeps its place, as `contextOf` draws it. An overlay whose chip is gone ends.
 */
const hasNoChip = <Row>(
  map: Fields<Row>,
  open: Open,
  filters: ReadonlyArray<DataTableFilterEntry>
): boolean => {
  if (open?.kind !== "chip" && open?.kind !== "chipOperator") return false;
  if (findFilter(filters, open.fieldId) !== undefined) return false;
  if (open.kind === "chipOperator" || open.ghost === null) return true;
  return fieldOf(map, open.fieldId)?.kind !== open.ghost.value.kind;
};

/**
 * The reducer over one state. Every write goes through `write`, which keeps the ghost chip and the
 * draft in step with the filters, and `settle`, which applies an open editor's draft as React Fuse's
 * exit paths do.
 */
const reducer = <Row>(map: Fields<Row>, state: State) => {
  // The state as the fields admit it, the same object when it already is, so a duplicated or
  // retired entry leaves with any intent, and only a change to the admitted filters counts. A draft
  // whose filter a host replaced is gone before any intent reads it.
  const current = parseColumnFilters(state.filters, map);
  const followed = hasNoChip(map, state.open, current)
    ? null
    : isSession(state.open)
      ? followFilters(map, state.open, current)
      : state.open;
  const start: State =
    sameFilters(state.filters, current) && followed === state.open
      ? state
      : { filters: current, open: followed };

  /**
   * The state with `filters` written. A write that empties the chip whose value popover is open
   * keeps a ghost of it, so the popover's anchor stays, and a write that fills it again puts it back
   * at the ghost's place. The draft follows the written filter, and so does the held operator.
   */
  const write = (from: State, filters: ReadonlyArray<DataTableFilterEntry>): State => {
    const open = from.open;
    if (!isSession(open)) return { ...from, filters: [...filters] };
    const held = heldAfterWrite(from.filters, filters, open.fieldId, open.held);
    if (open.kind === "field") {
      return { filters: [...filters], open: { ...followFilters(map, open, filters), held } };
    }
    const ghost = ghostAfterWrite(from.filters, filters, open.fieldId, open.ghost);
    const next = refillGhost(from.filters, filters, open.fieldId, open.ghost);
    return { filters: [...next], open: { ...followFilters(map, open, next), ghost, held } };
  };

  /** The state with the open editor's draft applied, if it writes anything. */
  const settle = (from: State): State => {
    const open = from.open;
    if (!isSession(open) || open.draft === null) return from;
    const field = fieldOf(map, open.fieldId);
    if (field === undefined) return from;
    const draft = open.draft;
    const next = draftWrite(
      field.kind,
      draft,
      findFilter(from.filters, open.fieldId),
      draft.range ?? undefined
    );
    return next === undefined
      ? from
      : write(from, setFilterValues(from.filters, open.fieldId, field, next.operator, next.values));
  };

  /** The state with `open` replaced, applying the draft of an editor the change leaves. */
  const reopen = (from: State, request: OpenRequest): State => {
    const open = from.open;
    const stays =
      request !== null &&
      isSession(open) &&
      request.kind === open.kind &&
      "fieldId" in request &&
      request.fieldId === open.fieldId;
    if (stays) {
      return {
        ...from,
        open: { ...open, operatorOpen: request.operatorOpen, view: request.view ?? null },
      };
    }
    const settled = settle(from);
    return { ...settled, open: opened(settled, request, "list") };
  };

  /** A freshly opened overlay for `request`, keeping the add menu's search while the menu stays. */
  const opened = (from: State, request: OpenRequest, origin: "list" | "edit"): Open => {
    if (request === null) return null;
    const previous = from.open;
    const view = request.view ?? null;
    const menuQuery = previous?.kind === "add" || previous?.kind === "field" ? previous.query : "";
    switch (request.kind) {
      case "add": {
        const left = previous?.kind === "field" ? fieldOf(map, previous.fieldId) : undefined;
        return {
          kind: "add",
          view,
          query: backQuery(previous, menuQuery),
          fromEditor: left !== undefined && !isListField(left),
          selectQuery: previous?.kind === "field" && previous.origin === "edit",
        };
      }
      case "chipOperator":
        return { kind: "chipOperator", fieldId: request.fieldId, view };
      case "field":
      case "chip": {
        const field = fieldOf(map, request.fieldId);
        const pinned =
          field !== undefined && isListField(field)
            ? [...pickedValues(field, findFilter(from.filters, request.fieldId))]
            : [];
        return request.kind === "field"
          ? {
              kind: "field",
              fieldId: request.fieldId,
              view,
              operatorOpen: request.operatorOpen,
              query: menuQuery,
              origin,
              pinned,
              order: null,
              valueQuery: "",
              draft: null,
              held: null,
            }
          : {
              kind: "chip",
              fieldId: request.fieldId,
              view,
              operatorOpen: request.operatorOpen,
              pinned,
              order: null,
              valueQuery: "",
              draft: null,
              held: null,
              ghost: null,
              reveal: 0,
            };
      }
    }
  };

  /**
   * The add menu's search after Back. A drill that `EditRequested` opened had no list to keep a
   * highlight in, so the search takes the field's name, whose row is then the first match.
   */
  const backQuery = (previous: Open, menuQuery: string): string => {
    if (previous?.kind !== "field" || previous.origin !== "edit") return menuQuery;
    return fieldOf(map, previous.fieldId)?.label ?? menuQuery;
  };

  /** The state after a write, and whether the admitted filters changed by value. */
  const result = (next: State): Updated => ({
    state: Equal.equals(next, start) ? start : next,
    applied: !sameFilters(current, next.filters),
  });

  /** Ends every editor on `fieldId`, or every one, without applying its draft. */
  const discard = (from: State, fieldId: string | null): State => {
    const open = from.open;
    const ends = open !== null && (fieldId === null || ("fieldId" in open && open.fieldId === fieldId));
    return ends ? { ...from, open: null } : from;
  };

  return { start, current, write, settle, reopen, opened, result, discard };
};

/**
 * Applies one intent to the filter's state through core's filter model.
 *
 * @template Row - The table's row type.
 * @param map - The fields.
 * @param state - The filter's state.
 * @param intent - What the user did.
 * @returns The next state, and whether its filters changed.
 */
export const update = <Row>(map: Fields<Row>, state: State, intent: Intent): Updated => {
  const { start, current, write, settle, reopen, opened, result, discard } = reducer(map, state);
  const open = start.open;
  // What the open list holds for its own field. A tick on another field, or with no list open, takes
  // the plain form of its count.
  const held = isSession(open) && "fieldId" in intent && intent.fieldId === open.fieldId ? open.held : null;
  switch (intent._tag) {
    case "BooleanPicked": {
      const field = fieldOf(map, intent.fieldId);
      if (field?.kind !== "boolean") return result(start);
      return result(
        write(start, toggleBoolean(current, intent.fieldId, field, intent.picked, firstOperator(field)))
      );
    }
    case "OptionToggled": {
      const field = fieldOf(map, intent.fieldId);
      if (field?.kind === "boolean") {
        if (intent.value !== "true" && intent.value !== "false") return result(start);
        const picked = intent.value === "true";
        return result(
          write(start, toggleBoolean(current, intent.fieldId, field, picked, firstOperator(field)))
        );
      }
      if (field?.kind !== "option" && field?.kind !== "multiOption") return result(start);
      return result(
        write(start, toggleOption(current, intent.fieldId, field, intent.value, firstOperator(field), held))
      );
    }
    case "OptionsSet": {
      const field = fieldOf(map, intent.fieldId);
      if (field?.kind !== "option" && field?.kind !== "multiOption") return result(start);
      return result(
        write(
          start,
          setOptionValues(current, intent.fieldId, field, intent.values, firstOperator(field), held)
        )
      );
    }
    case "ValuesCleared":
      return result(write(start, removeFilter(current, intent.fieldId)));
    case "OperatorChanged": {
      const field = fieldOf(map, intent.fieldId);
      const closed = open?.kind === "chipOperator" ? { ...start, open: null } : start;
      if (field === undefined) return result(closed);
      const upper = field.kind === "number" ? intent.upper : undefined;
      return result(write(closed, setFilterOperator(current, intent.fieldId, field, intent.operator, upper)));
    }
    case "DraftChanged": {
      const edited = isSession(open) ? fieldOf(map, open.fieldId) : undefined;
      if (!isSession(open) || edited === undefined || isListField(edited)) return result(start);
      const drafted: State = {
        ...start,
        open: {
          ...open,
          draft: {
            operator: intent.operator,
            values: [...intent.values],
            edited: true,
            range: intent.range ?? null,
            lastEdited: intent.position ?? open.draft?.lastEdited ?? 1,
            seen: findFilter(current, open.fieldId) ?? null,
          },
        },
      };
      const commit = intent.commit ?? "none";
      if (commit === "none") return result(drafted);
      const settled = settle(drafted);
      return result(commit === "close" ? { ...settled, open: null } : settled);
    }
    case "DraftOperatorChanged": {
      const field = isSession(open) ? fieldOf(map, open.fieldId) : undefined;
      if (!isSession(open) || field === undefined || isListField(field)) return result(start);
      const range = intent.range ?? open.draft?.range ?? undefined;
      const base = open.draft ?? draftFor(field, findFilter(current, open.fieldId), range);
      const draft = changeDraftOperator(field.kind, base, intent.operator, range);
      return result(
        settle({
          ...start,
          open: {
            ...open,
            operatorOpen: false,
            draft: {
              ...draft,
              values: [...draft.values],
              range: range ?? null,
              lastEdited: open.draft?.lastEdited ?? 1,
              seen: findFilter(current, open.fieldId) ?? null,
            },
          },
        })
      );
    }
    case "DraftSettled": {
      const settled = settle(start);
      return result(intent.close ? { ...settled, open: null } : settled);
    }
    case "Removed":
      return result(write(discard(start, intent.fieldId), removeFilter(current, intent.fieldId)));
    case "Discarded":
      return result(discard(start, intent.fieldId));
    case "Cleared":
      return result(write(discard(start, null), []));
    case "OpenChanged":
      return result(reopen(start, intent.open));
    case "QueryChanged":
      return open?.kind === "add" || open?.kind === "field"
        ? result({ ...start, open: { ...open, query: intent.query } })
        : result(start);
    case "ValueQueryChanged":
      return isSession(open)
        ? result({ ...start, open: { ...open, valueQuery: intent.query } })
        : result(start);
    case "FilterShown": {
      const field =
        isSession(open) && open.fieldId === intent.fieldId ? fieldOf(map, intent.fieldId) : undefined;
      if (!isSession(open) || field === undefined) return result(start);
      const draft = followFilter(
        field.kind,
        followFilter(field.kind, open.draft, intent.value ?? undefined),
        findFilter(current, open.fieldId)
      );
      const followed = { ...open, draft };
      return result({
        ...start,
        open: followed.kind === "chip" && intent.value !== null ? { ...followed, ghost: null } : followed,
      });
    }
    case "ListOrderTaken":
      return isSession(open) && open.fieldId === intent.fieldId && open.order === null
        ? result({
            ...start,
            open: { ...open, order: { pinned: [...intent.pinned], rest: [...intent.rest] } },
          })
        : result(start);
    case "EditRequested": {
      const field = fieldOf(map, intent.fieldId);
      // A toggle that is on has no editor.
      if (field === undefined || isToggleOn(field, findFilter(current, intent.fieldId))) return result(start);
      // Leaving an editor applies its draft, as React Fuse's `edit` applies every draft first.
      const settled = settle(start);
      const shown = settled.open;
      const view = intent.view ?? open?.view ?? undefined;
      // A request for the chip already open, or for its ghost, keeps the session and the ghost's
      // place, and reveals the chip again, as each `actions.edit` does.
      if (shown?.kind === "chip" && shown.fieldId === intent.fieldId) {
        return result({
          ...settled,
          open: { ...shown, operatorOpen: false, view: view ?? null, reveal: shown.reveal + 1 },
        });
      }
      if (findFilter(settled.filters, intent.fieldId) !== undefined) {
        return result({
          ...settled,
          open: opened(settled, { kind: "chip", fieldId: intent.fieldId, operatorOpen: false, view }, "list"),
        });
      }
      if (isListField(field)) return result(settled);
      return result({
        ...settled,
        open: opened(settled, { kind: "field", fieldId: intent.fieldId, operatorOpen: false, view }, "edit"),
      });
    }
  }
};

/**
 * The draft an open editor shows for its field: its own while the applied filter is still the one
 * it started from or one it says, else the one it starts from, the applied filter or the field's
 * first operator, with a new number range over `range`.
 *
 * @template Row - The table's row type.
 * @param field - The edited field.
 * @param open - The editor's session.
 * @param filters - The applied filters.
 * @param range - The number field's known range, if any.
 * @returns The draft.
 */
export const shownDraft = <Row>(
  field: Field<Row>,
  open: Session,
  filters: ReadonlyArray<DataTableFilterEntry>,
  range: readonly [number, number] | undefined
): EditorDraft => {
  const applied = findFilter(filters, open.fieldId);
  return followFilter(field.kind, open.draft, applied) ?? draftFor(field, applied, range);
};

export type { Session };
