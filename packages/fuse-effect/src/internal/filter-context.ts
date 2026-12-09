/**
 * What every part of DataTableFilter's view reads for one render: the fields, the parsed filters,
 * the chips with the ghost, the facets, the strings, the matcher and the ids, resolved once by
 * `view` and handed to the bar, the add menu, the value popover and the editors.
 */
import { LocalizedStringFormatter } from "@internationalized/string";
import type * as Html from "effect/ui/html/Html";
import { makeComboboxFilter } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import { createFacetReader } from "@elmeragroup/fuse-core/components/data-table-filter/filter-facets";
import type {
  ClientFacets,
  FacetReader,
} from "@elmeragroup/fuse-core/components/data-table-filter/filter-facets";
import type { AnyFilterFacets } from "@elmeragroup/fuse-core/components/data-table-filter/filter-fields";
import type {
  DataTableFilterEntry,
  FilterKind,
  FilterOperator,
  FilterValue,
  IsoDate,
} from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import { findFilter } from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import { parseColumnFilters } from "@elmeragroup/fuse-core/components/data-table-filter/filter-parse";
import { dataTableFilterStrings } from "@elmeragroup/fuse-core/components/data-table-filter/intl/index";
import type { DataTableFilterStringKey } from "@elmeragroup/fuse-core/components/data-table-filter/intl/index";
import { operatorKey } from "@elmeragroup/fuse-core/components/data-table-filter/operator-keys";
import type { SupportedLocale } from "@elmeragroup/fuse-core/intl/supported-locale";

import { fieldOf } from "./filter-fields";
import type { DateField, Field, Fields } from "./filter-fields";
import type { Intent, State } from "./filter-state";

/**
 * One chip: a filter, or the ghost of one whose editor emptied it while its value popover stays
 * open.
 *
 * @template Row - The table's row type.
 */
export type ChipFilter<Row> = {
  /** The field's id. */
  readonly id: string;
  readonly field: Field<Row>;
  /** The applied value. A ghost keeps the value it had before its editor emptied it. */
  readonly value: FilterValue;
  /** Whether the chip is a ghost, drawn dashed with its Operator disabled. */
  readonly ghost: boolean;
};

/**
 * What a date editor hands the consumer's calendar slot.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 */
export type DateEditorState<Row, Msg> = {
  /** The edited field. */
  readonly field: DateField<Row>;
  /** The current operator. */
  readonly operator: FilterOperator<"date">;
  /** Whether the operator takes one date or a range. */
  readonly target: "single" | "range";
  /** The draft's dates in their positions, start then end. Empty until every date is set. */
  readonly values: ReadonlyArray<IsoDate>;
  /**
   * The message that applies complete values. A single date also closes the editor's overlay, and a
   * completed range stays open. Send it from the calendar's own change event.
   */
  readonly change: (values: ReadonlyArray<IsoDate>) => Msg;
  /** The locale the filter's strings use, for the calendar's own. */
  readonly locale: SupportedLocale;
};

/**
 * A date editor's slot: the consumer's calendar in place of the date inputs. The presets and the
 * header stay.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 */
export type DateEditorSlot<Row, Msg> = (
  h: Html.H<Msg>,
  editor: DateEditorState<Row, Msg>
) => View.Content<Msg, never>;

/** One action of a values footer. */
export type ValuesFooterAction = "selectAll" | "clearValues" | "done";

/**
 * A row of actions at the foot of each value list, below its scrolling rows and always in view: a
 * value submenu of the add menu and a chip's option editor.
 */
export type ValuesFooterOptions = {
  /**
   * The actions, in order: `selectAll` picks every option in the list's scope, past the 50 shown
   * rows, or every option the search matches, beside the values already picked, and leaves out a
   * boolean or single-select field; `clearValues` removes only the field's filter and keeps the list
   * open; `done` closes the list. All three when left out.
   */
  readonly actions?: ReadonlyArray<ValuesFooterAction> | undefined;
  /** The fields whose lists show the footer. Every option, multi-option and boolean field's when left out. */
  readonly fields?: ReadonlyArray<string> | undefined;
  /** The actions' labels, over the dictionary's "Select all", "Clear all" and "Done". */
  readonly labels?: Partial<Readonly<Record<ValuesFooterAction, string>>> | undefined;
};

/**
 * One render of the filter's view.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 */
export type FilterContext<Row, Msg> = {
  readonly h: Html.H<Msg>;
  readonly map: Fields<Row>;
  readonly state: State;
  /** The filters the fields admit, in chip order. */
  readonly filters: ReadonlyArray<DataTableFilterEntry>;
  /** The chips, the ghost in its place. */
  readonly chips: ReadonlyArray<ChipFilter<Row>>;
  /** The id of the chip whose value popover is open, or `null`. */
  readonly editing: string | null;
  readonly facets: FacetReader;
  readonly toMsg: (intent: Intent) => Msg;
  readonly locale: SupportedLocale;
  readonly format: (key: DataTableFilterStringKey, vars?: Record<string, string | number>) => string;
  readonly formatOperator: (operator: FilterOperator, kind: FilterKind, fieldId: string) => string;
  /** The locale's case-, accent- and punctuation-insensitive "contains", as the kit's lists match. */
  readonly contains: (text: string, query: string) => boolean;
  readonly dateEditor: DateEditorSlot<Row, Msg> | undefined;
  readonly valuesFooter: ValuesFooterOptions | undefined;
  /** An id that stays the same across renders, from the reader's place in the view. */
  readonly id: (name: string) => string;
  /** The ids the bar's parts and overlays share. */
  readonly ids: {
    readonly trigger: string;
    readonly chip: (fieldId: string) => string;
    readonly value: (fieldId: string) => string;
    /** The add menu's "Add filter" dialog. */
    readonly addDialog: string;
    /** A value submenu's dialog, named by its field. */
    readonly fieldDialog: (fieldId: string) => string;
    /** Quick search's group of values. */
    readonly quickGroup: string;
  };
};

/** What `contextOf` reads from the view's options. */
export type ContextInput<Row, Msg> = {
  readonly fields: Fields<Row>;
  readonly state: State;
  readonly facets?: AnyFilterFacets | undefined;
  readonly serverFacets?: AnyFilterFacets | undefined;
  readonly toMsg: (intent: Intent) => Msg;
  readonly formatOperator?:
    | ((operator: FilterOperator, kind: FilterKind, fieldId: string) => string | undefined)
    | undefined;
  readonly dateEditor?: DateEditorSlot<Row, Msg> | undefined;
  readonly valuesFooter?: ValuesFooterOptions | undefined;
};

/** The client facets a view's `facets` hold, by field. */
const clientOf = (facets: AnyFilterFacets | undefined): ClientFacets | undefined =>
  facets === undefined
    ? undefined
    : {
        counts: (fieldId) => (Object.hasOwn(facets, fieldId) ? facets[fieldId]?.counts : undefined),
        range: (fieldId) => (Object.hasOwn(facets, fieldId) ? facets[fieldId]?.range : undefined),
      };

/**
 * Resolves one render's context.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @param h - The view helper.
 * @param input - The view's options.
 * @param locale - The resolved locale.
 * @param id - The reader's id maker.
 * @returns The context.
 */
export const contextOf = <Row, Msg>(
  h: Html.H<Msg>,
  input: ContextInput<Row, Msg>,
  locale: SupportedLocale,
  id: (name: string) => string
): FilterContext<Row, Msg> => {
  const { fields: map, state } = input;
  const strings = new LocalizedStringFormatter(locale, dataTableFilterStrings);
  const filters = parseColumnFilters(state.filters, map);
  const chips: Array<ChipFilter<Row>> = filters.flatMap((entry) => {
    const field = fieldOf(map, entry.id);
    return field === undefined ? [] : [{ id: entry.id, value: entry.value, field, ghost: false }];
  });
  const open = state.open;
  // A ghost shows while its editor is open, when its value is still of its field's kind.
  if (open?.kind === "chip" && open.ghost !== null && findFilter(filters, open.fieldId) === undefined) {
    const field = fieldOf(map, open.fieldId);
    if (field !== undefined && field.kind === open.ghost.value.kind) {
      chips.splice(Math.min(open.ghost.index, chips.length), 0, {
        id: open.fieldId,
        value: open.ghost.value,
        field,
        ghost: true,
      });
    }
  }
  // The value popover opens only on a chip the bar draws, so a filter a host drops takes its
  // popover with it.
  const editing =
    open?.kind === "chip" && chips.some((chip) => chip.id === open.fieldId) ? open.fieldId : null;
  const { contains } = makeComboboxFilter(locale);
  const format = (key: DataTableFilterStringKey, vars?: Record<string, string | number>) =>
    strings.format(key, vars);
  return {
    h,
    map,
    state,
    filters,
    chips,
    editing,
    facets: createFacetReader(map, input.serverFacets, clientOf(input.facets)),
    toMsg: input.toMsg,
    locale,
    format,
    formatOperator: (operator, kind, fieldId) => {
      const key = operatorKey(kind, operator);
      return input.formatOperator?.(operator, kind, fieldId) ?? (key === undefined ? operator : format(key));
    },
    contains,
    dateEditor: input.dateEditor,
    valuesFooter: input.valuesFooter,
    id,
    ids: {
      trigger: id("trigger"),
      chip: (fieldId) => id(`chip-${fieldId}`),
      value: (fieldId) => id(`value-${fieldId}`),
      addDialog: id("add-dialog"),
      fieldDialog: (fieldId) => id(`field-dialog-${fieldId}`),
      quickGroup: id("quick"),
    },
  };
};
