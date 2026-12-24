"use client";

// DataTableFilter.Root renders no element. It owns the shared state the way Command.Root does:
// the table's `columnFilters`, read through the table and never copied, the overlays' handles, the
// chip whose editor is open in the value popover, the field drilled into in the add menu, the
// ghost chip, and where focus goes after an action. Every part reads it through the contexts in
// `data-table-filter-context.ts` and writes through `actions`, so only this module knows the state
// lives in TanStack.

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ReactElement, ReactNode } from "react";

import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { Popover as PopoverPrimitive } from "@base-ui/react/popover";

import {
  filterChips,
  ghostAfterWrite,
  refillGhost,
} from "@elmeragroup/fuse-core/components/data-table-filter/filter-chips";
import type {
  DataTableFilterEntry,
  DataTableFilterState,
  FilterKind,
  FilterOperator,
  FilterValue,
} from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import {
  findFilter,
  heldAfterWrite,
  isToggleOn,
  removeFilter,
  sameFilters,
  setFilterOperator,
  setFilterValues,
  setOptionValues,
  toggleBoolean,
  toggleOption,
} from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import { viewColumnFilters } from "@elmeragroup/fuse-core/components/data-table-filter/filter-parse";
import { dataTableFilterStrings } from "@elmeragroup/fuse-core/components/data-table-filter/intl/index";
import { operatorKey } from "@elmeragroup/fuse-core/components/data-table-filter/operator-keys";
import { isListField } from "@elmeragroup/fuse-core/components/data-table-filter/option-list";
import { activeElementFrom } from "@elmeragroup/fuse-core/dom/active-element";
import { focusEdge } from "@elmeragroup/fuse-core/dom/data-table-filter/filter-focus";
import type { StripPress } from "@elmeragroup/fuse-core/dom/data-table-filter/strip-press";
import { containsAcrossShadowRoots, isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";

import { useLocalizedStrings } from "../../hooks/use-localized-strings";
import { useRenderAdjustedState } from "../../hooks/use-render-adjusted-state";
import { useLocale } from "../../intl/locale-context";
import {
  DataTableFilterContext,
  DataTableFilterInternalContext,
  drillKey,
  editKey,
} from "./data-table-filter-context";
import type {
  ChipFilter,
  DataTableFilterContextValue,
  DataTableFilterInternals,
  DraftOwner,
  OverlayKind,
  RegisteredChip,
  RegisteredTrigger,
  RegisteredValue,
  ValuePayload,
} from "./data-table-filter-context";
import type { FilterTableSource } from "./data-table-filter-source";
import { createFacetReader } from "./filter-facets";
import type { AnyFilterFacets, FilterFacets, FilterFieldMap } from "./filter-fields";
import { firstOperator } from "./filter-fields";

/**
 * The field the user works with and the overlay that holds it, or will: the add menu for a drill
 * or a value submenu, the value popover for a chip's editor. An editor asked for while the add menu
 * is on the page is `queued`. It opens once the menu has closed and returned focus, since opened
 * earlier, focus-out would close it again. A drill is `queued` when Base UI ignored the menu's open.
 * The Root then opens the menu once the `close()` before it has rendered. Every request replaces the
 * record, so a newer one wins and `close()` cancels a queued one. An overlay that finishes its exit
 * clears the record only while it still holds it, so a field opened during that exit stays active.
 */
type Intent = { readonly field: string; readonly owner: "menu" | "value"; readonly queued: boolean } | null;

/**
 * The intent once the add menu opens, whatever came before. The menu shows a field, so that field
 * is active. A menu record that is not queued is a drill asked for with this open, so it stays.
 * Otherwise a drill the menu still shows from before, such as one its interrupted exit kept,
 * becomes active, and with no drill the field list shows and no field is active. A queued editor,
 * a cleared record and another chip's open editor all give way.
 *
 * @param current - The intent before the menu opened.
 * @param drilled - The drill the menu shows, if any.
 * @returns The intent.
 */
function intentOnMenuOpen(current: Intent, drilled: string | null): Intent {
  if (current?.owner === "menu" && !current.queued) {
    return current;
  }
  return drilled === null ? null : { field: drilled, owner: "menu", queued: false };
}

/**
 * The focus request once the add menu opens. A drill's request that is already there stays, a
 * fresh drill's included. A drill the menu still shows from before asks for focus again, since a
 * chip's editor opened during the menu's exit replaced its request. With no drill, the field list
 * shows, and Base UI focuses its search. A drill's other state needs no restoring, because
 * `drillOrigin` changes only with `drilled`, and `returnTo` is `null` whenever `drilled` is set.
 *
 * @param current - The focus request before the menu opened.
 * @param drilled - The drill the menu shows, if any.
 * @returns The focus request.
 */
function focusOnMenuOpen(current: string | null, drilled: string | null): string | null {
  if (current?.startsWith("drill:") === true || drilled === null) {
    return current;
  }
  return drillKey(drilled);
}

/** Adds `entry` to the mounted parts and returns the cleanup that takes out only that entry. */
function register<T>(mounted: Set<T>, entry: T): () => void {
  mounted.add(entry);
  return () => {
    mounted.delete(entry);
  };
}

/** The field's part that mounted last and is still mounted. */
function latestOf<T extends { readonly fieldId: string }>(
  mounted: ReadonlySet<T>,
  fieldId: string
): T | undefined {
  return [...mounted].findLast((entry) => entry.fieldId === fieldId);
}

/** The mounted part with this id. */
function withId<T extends { readonly id: string }>(
  mounted: ReadonlySet<T>,
  id: string | undefined
): T | undefined {
  return [...mounted].find((entry) => entry.id === id);
}

/**
 * Registers a part an overlay opens from. When the part unmounts under its open overlay, `follow`
 * runs in a microtask, once a Bar mounted in the same commit has registered its own parts. A ref that
 * detaches and attaches again leaves the part mounted, so nothing runs.
 */
function registerOpener<T extends { readonly id: string; readonly element: HTMLElement }>(
  mounted: Set<T>,
  entry: T,
  follow: () => void
): () => void {
  const unregister = register(mounted, entry);
  return () => {
    unregister();
    if (entry.element.getAttribute("aria-expanded") !== "true") return;
    queueMicrotask(() => {
      if (withId(mounted, entry.id) === undefined) follow();
    });
  };
}

/**
 * Props for `DataTableFilter.Root`.
 *
 * @template TFields - The fields map, from `defineFilterFields`.
 */
export type DataTableFilterRootProps<TFields extends FilterFieldMap = FilterFieldMap> = {
  /**
   * The table, from TanStack Table 9.2 or later: `useTable` or a Fuse table hook with
   * `columnFilteringFeature`. The filter reads and writes its `columnFilters` state, and every
   * filter value is a plain object, `{ kind, operator, values }`. To filter on the client, add
   * `createDataTableFilterFn({ timeZone })` to the features' `filterFns` and name it in
   * `defaultColumn.filterFn`.
   */
  table: FilterTableSource;
  /**
   * The filterable fields keyed by column id, from `defineFilterFields<Row>()`. The map checks
   * each field's kind against the column's type and each option's value against the column's
   * values. It holds no functions, so a server module can define it and pass it to the client.
   *
   * A text field matches `contains` by default; list `startsWith` in its `operators` for a prefix
   * match, such as an ID typed from its start. A boolean field filters a column of `true` and
   * `false` through a Yes and No list with counts, named by `trueLabel` and `falseLabel`. Give it
   * `toggle: true` for a scope such as "My orders" that is on or off. Its add-menu row ticks the
   * filter on and off, and its chip is its name and Remove. With `manualFiltering` a toggle's id
   * need not be a column, since the server decides what it means. A date field lists its presets
   * by key, such as `presets: ["today", "yesterday", "thisWeek", "lastMonth"]`. A period preset
   * covers the whole period, and a week starts on the locale's first day.
   */
  fields: TFields;
  /**
   * Server counts and ranges. They win over TanStack faceting, and with `manualFiltering` they
   * are the only source, since TanStack would count the current page only. An absent entry means
   * unknown, and its list shows no counts.
   */
  facets?: FilterFacets<TFields> | undefined;
  /**
   * The zone for date presets and the date editor's today. Defaults to the runtime zone. Pass the
   * zone given to `createDataTableFilterFn`, so the presets and the date matches agree on the
   * calendar day.
   */
  timeZone?: string | undefined;
  /**
   * An operator's label for one field. Return `undefined` to keep the dictionary's. The field id
   * lets one field relabel an operator without changing every field of its kind.
   */
  formatOperator?:
    | ((operator: FilterOperator, kind: FilterKind, fieldId: string) => string | undefined)
    | undefined;
  /**
   * Called with the field whose submenu or editor opens, and `null` when it closes, so a server can
   * fetch that field's facets first.
   */
  onActiveFieldChange?: ((fieldId: string | null) => void) | undefined;
  /**
   * The `DataTableFilter.Bar`, `DataTableFilter.Content` and `DataTableFilter.ValueContent`, as
   * siblings, never one inside another, and anything else that reads the filter. A part outside
   * its Root or chip throws a `DataTableFilterCompositionError` that names the fix. Inside the
   * Root, `useDataTableFilter().actions.edit(fieldId)` opens a field's editor. It opens the value
   * popover of a field with a chip, and otherwise the add menu on a text, number or date field's
   * editor.
   */
  children?: ReactNode;
};

/** A request to show a field's editor in the value popover. */
type EditRequest = {
  readonly fieldId: string;
  /** The id of the Value the popover opens from, since each Bar in the Root renders its own. */
  readonly valueId: string;
};

type Ghost = {
  readonly id: string;
  readonly value: FilterValue;
  readonly index: number;
  /** Whether a render has shown the ghost, with its field's filter gone from the table. */
  readonly shown: boolean;
};

type FocusTarget = { readonly chip: string; readonly edge: "first" | "last" } | { readonly trigger: true };

/**
 * Where focus goes when a chip is removed: the next chip's first segment, else the previous chip's
 * last, else the Trigger.
 */
function neighborTarget(list: readonly { readonly id: string }[], index: number): FocusTarget {
  const next = list[index + 1];
  if (next !== undefined) {
    return { chip: next.id, edge: "first" };
  }
  const previous = list[index - 1];
  return previous === undefined ? { trigger: true } : { chip: previous.id, edge: "last" };
}

/**
 * The filter's state, which renders no element. It reads and writes the table's `columnFilters`
 * through `table.setColumnFilters`, so controlled and uncontrolled state come from the table's own
 * options. Render the Bar, `Content` and `ValueContent` inside it as siblings, and anything else
 * that reads the filter, such as a `Clear` in the table's empty state.
 *
 * @template TFields - The fields map, from `defineFilterFields`.
 */
export function DataTableFilterRoot<TFields extends FilterFieldMap>({
  table,
  fields,
  facets,
  timeZone,
  formatOperator,
  onActiveFieldChange,
  children,
}: DataTableFilterRootProps<TFields>): ReactElement {
  const strings = useLocalizedStrings(dataTableFilterStrings);
  const { locale } = useLocale();
  // Apps narrow `useFuseTable`'s selector, so the filter cannot rely on the app re-rendering it.
  // It subscribes to the atom itself.
  const filtersAtom = table.atoms.columnFilters;
  const subscribe = useCallback(
    (onChange: () => void) => {
      const subscription = filtersAtom.subscribe(() => {
        onChange();
      });
      return () => {
        subscription.unsubscribe();
      };
    },
    [filtersAtom]
  );
  const getSnapshot = useCallback(() => filtersAtom.get(), [filtersAtom]);
  const columnFilters = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const filters = viewColumnFilters(columnFilters, fields);
  const knownFacets: AnyFilterFacets | undefined = facets;

  const [menuHandle] = useState(() => MenuPrimitive.createHandle());
  const [valueHandle] = useState(() => PopoverPrimitive.createHandle<ValuePayload>());
  // The field the value popover keeps mounted, through its exit animation too. Each open, move or
  // `edit()` stores a new object, so the reveal below runs again for the same field.
  const [editRequest, setEditRequest] = useState<EditRequest | null>(null);
  const editing = editRequest?.fieldId ?? null;
  const openerId = editRequest?.valueId;
  const [ghost, setGhost] = useRenderAdjustedState<Ghost | null>(null);
  // The field the person works with now, apart from what stays mounted for an exit.
  const [intent, setIntent] = useState<Intent>(null);
  const [focusRequest, setFocusRequest] = useState<string | null>(null);
  const [drilled, setDrilled] = useState<string | null>(null);
  const [drillOrigin, setDrillOrigin] = useState<"list" | "edit">("list");
  const [returnTo, setReturnTo] = useState<string | null>(null);
  const pendingFocus = useRef<FocusTarget | null>(null);
  // Each chip's Operator, Value and Remove, by field id, so focus can move to a neighbor chip's
  // segment whatever element it renders.
  const segments = useRef(new Map<string, Set<HTMLElement>>());
  const registerSegment = useCallback((fieldId: string, element: HTMLElement) => {
    const set = segments.current.get(fieldId) ?? new Set<HTMLElement>();
    set.add(element);
    segments.current.set(fieldId, set);
    return () => {
      set.delete(element);
    };
  }, []);
  // Each open editor's draft, by editor key. Every exit path settles them, each in at most one
  // write. A Clear or a Remove of the edited filter discards them, and so does the app removing that
  // filter, so a closing editor never writes a filter back.
  const drafts = useRef(new Map<string, DraftOwner>());
  const registerDraft = useCallback((key: string, owner: DraftOwner) => {
    drafts.current.set(key, owner);
    return () => {
      if (drafts.current.get(key) === owner) {
        drafts.current.delete(key);
      }
    };
  }, []);
  const applyDrafts = () => {
    for (const owner of [...drafts.current.values()]) {
      owner.settle();
    }
  };
  // Each chip strip's press. A strip holds the width of a chip a draft writes during a press, and
  // a reveal must measure the chips' own widths.
  const pressHolds = useRef(new Set<Pick<StripPress, "holdChip" | "releaseHold">>());
  const registerPressHold = useCallback((press: Pick<StripPress, "holdChip" | "releaseHold">) => {
    pressHolds.current.add(press);
    return () => {
      pressHolds.current.delete(press);
    };
  }, []);
  const discardDrafts = (keys: readonly string[] | null) => {
    for (const [key, owner] of drafts.current) {
      if (keys === null || keys.includes(key)) {
        owner.discard();
      }
    }
  };
  const keysOf = (fieldId: string | null) =>
    fieldId === null ? null : [editKey(fieldId), drillKey(fieldId)];
  /**
   * A press on Clear, or on a chip's Remove, ends the editing sessions it is about to remove, in
   * the button's own capture handlers. That runs before the press blurs the editor, before Base UI
   * dismisses the overlay, and before any settle, so the button's click makes the one write. A
   * press that slides off before its click therefore drops the unapplied draft, and the applied
   * filter stays as it was.
   */
  const discardEditors = (fieldId: string | null) => {
    discardDrafts(keysOf(fieldId));
    setIntent((current) =>
      current !== null && (fieldId === null || current.field === fieldId) ? null : current
    );
    // The overlay holding an ended editor closes now, so neither a control's buffered input nor
    // any later input in it outlives the session.
    if (fieldId === null || drilled === fieldId) {
      menuHandle.close();
    }
    if (fieldId === null || editing === fieldId) {
      valueHandle.close();
    }
  };
  // Every open starts a fresh editing session: the editors mount anew, while a closing editor's
  // late callbacks stay with the session that ended.
  const [openCount, setOpenCount] = useState(0);
  // This follows the Command.Root pattern: overlays register on mount, so a press with nothing to open can
  // name the missing part. Only press handlers read them, so they are refs, not state.
  const contentRegistered = useRef(false);
  const valueContentRegistered = useRef(false);
  const registerContent = useCallback(() => {
    contentRegistered.current = true;
    return () => {
      contentRegistered.current = false;
    };
  }, []);
  const registerValueContent = useCallback(() => {
    valueContentRegistered.current = true;
    return () => {
      valueContentRegistered.current = false;
    };
  }, []);
  // The mounted Triggers, Chips and Values, from their refs, so a consumer `id` cannot break a focus
  // move or the reveal below. Each Bar in the Root renders its own, and one that unmounts leaves the
  // others registered.
  const triggers = useRef(new Set<RegisteredTrigger>());
  const chipElements = useRef(new Set<RegisteredChip>());
  const values = useRef(new Set<RegisteredValue>());
  const followOpener = useRef<Record<OverlayKind, () => void> | null>(null);
  const registerTrigger = useCallback(
    (trigger: RegisteredTrigger) =>
      registerOpener(triggers.current, trigger, () => followOpener.current?.menu()),
    []
  );
  const registerChip = useCallback((chip: RegisteredChip) => register(chipElements.current, chip), []);
  const registerValue = useCallback(
    (entry: RegisteredValue) => registerOpener(values.current, entry, () => followOpener.current?.value()),
    []
  );
  // Each overlay's popups, from their refs, so focus return counts only this Root's own.
  const overlays = useRef({ menu: new Set<HTMLElement>(), value: new Set<HTMLElement>() });
  const registerOverlay = useCallback((kind: OverlayKind, element: HTMLElement) => {
    const set = overlays.current[kind];
    set.add(element);
    return () => {
      set.delete(element);
    };
  }, []);
  // Each Bar renders its own chip for a field, so the one around the Value the popover opened from
  // comes first.
  const chipElement = useCallback(
    (fieldId: string) => {
      const opener = withId(values.current, openerId)?.element ?? null;
      const chip =
        [...chipElements.current].find(
          ({ fieldId: id, element }) => id === fieldId && element.contains(opener)
        ) ?? latestOf(chipElements.current, fieldId);
      return chip?.element ?? null;
    },
    [openerId]
  );
  // Each Bar renders its own chip for a field, and `chipElement` returns only one of them, so each
  // strip also finds its chip through that field's segments.
  const holdWrittenChip = useCallback(
    (fieldId: string) => {
      const elements = [chipElement(fieldId), ...(segments.current.get(fieldId) ?? [])];
      for (const press of pressHolds.current) {
        for (const element of elements) {
          if (element !== null) {
            press.holdChip(element);
          }
        }
      }
    },
    [chipElement]
  );
  const latestTrigger = () => [...triggers.current].at(-1);

  const activeGhost = ghost?.id === editing ? ghost : null;
  const chipsOf = (state: DataTableFilterState) => filterChips(state, (id) => fields[id], activeGhost);
  const chips = chipsOf(filters);
  // An app can call an action from a callback an earlier render made, such as a toast's Undo, whose
  // `filters` miss what the table took since. So `remove` and `edit` look for the filter in the table.
  const filtersNow = () => viewColumnFilters(filtersAtom.get(), fields);
  // A shown ghost ends once its filter is back, whoever wrote it. A controlled table can take a
  // write in a later render, so the ghost waits for the filter to go, and stays until it is back.
  if (ghost !== null) {
    const applied = findFilter(filters, ghost.id) !== undefined;
    if (applied && ghost.shown) setGhost(null);
    if (!applied && !ghost.shown) setGhost({ ...ghost, shown: true });
  }
  // A filter the host drops takes its value popover with it, and the editor's draft applies nothing.
  // A write inside a transition renders the table before its ghost, so the session that emptied its
  // own chip keeps its popover until the ghost shows.
  const orphaned = editing !== null && !chips.some((chip) => chip.id === editing);
  const emptiedIn = useRef<typeof editRequest>(null);
  useLayoutEffect(() => {
    if (activeGhost !== null) emptiedIn.current = null;
    if (!orphaned || !valueHandle.isOpen || emptiedIn.current === editRequest) return;
    discardDrafts([editKey(editing)]);
    valueHandle.close();
  });

  // The operator the open value list's filter had when it last held several values. A submenu's close
  // and any fresh opening drop it. A closed popover's stays, unread, until then or the next write.
  const heldOperator = useRef<FilterOperator | null>(null);
  // The field whose value list is open now, or whose value popover is. An overlay in its exit is not
  // open. A search that filters a submenu's row out unmounts its list and leaves its field the intent,
  // so in the menu the field also needs a submenu on the page.
  const openField = () => {
    if (intent?.owner !== "menu") return valueHandle.isOpen ? intent?.field : undefined;
    const listed = [...overlays.current.menu].some((popup) => popup.dataset.field === intent.field);
    return menuHandle.isOpen && listed ? intent.field : undefined;
  };
  const heldFor = (fieldId: string) => (openField() === fieldId ? heldOperator.current : null);

  // The filters each write leaves that the table does not show yet, oldest first. A controlled table
  // can take a write in a later render, after the user has made the next one.
  const unshown = useRef<readonly DataTableFilterState[]>([]);
  const shownFilters = useRef<DataTableFilterState>(filters);
  useLayoutEffect(() => {
    if (sameFilters(shownFilters.current, filters)) return;
    shownFilters.current = filters;
    const shown = unshown.current.findIndex((write) => sameFilters(write, filters));
    // A host may skip a write that a later one replaced. Filters from elsewhere end them all.
    unshown.current = shown === -1 ? [] : unshown.current.slice(shown + 1);
  });

  /**
   * Commits one user decision in one `setColumnFilters` call. The updater reads TanStack's latest
   * state, so two quick toggles never lose one. Entries for columns that are not fields stay as
   * they are.
   */
  const commit = (reducer: (state: DataTableFilterState) => DataTableFilterEntry[]) => {
    const apply = (state: DataTableFilterState) =>
      activeGhost === null ? reducer(state) : refillGhost(state, reducer(state), activeGhost.id, activeGhost);
    const after = apply(filters);
    const listed = openField();
    heldOperator.current =
      listed === undefined ? null : heldAfterWrite(filters, after, listed, heldFor(listed));
    const written = unshown.current.at(-1) ?? filters;
    const latest = apply(written);
    unshown.current = [...unshown.current, latest];
    if (editing !== null) {
      // A host may drop the earlier writes, and the shown filters are then the ones this empties.
      const next =
        ghostAfterWrite(written, latest, editing, activeGhost) ??
        ghostAfterWrite(filters, after, editing, activeGhost);
      // The render that shows a refilled chip ends its ghost.
      if (next !== null && next !== activeGhost) {
        emptiedIn.current = editRequest;
        setGhost({ id: editing, ...next, shown: false });
      }
    }
    table.setColumnFilters((previous) => {
      const foreign = previous.filter((entry) => !Object.hasOwn(fields, entry.id));
      return [...foreign, ...apply(viewColumnFilters(previous, fields))];
    });
  };

  const facetReader = createFacetReader(table, fields, knownFacets);

  // Focuses the target's segment that takes focus, else the Trigger. Returns the element that took
  // focus.
  const focusTarget = (target: FocusTarget): HTMLElement | null =>
    "trigger" in target
      ? focusEdge(undefined, "first", latestTrigger()?.element ?? null)
      : focusEdge(segments.current.get(target.chip), target.edge, latestTrigger()?.element ?? null);

  // Focuses the neighbor of a chip that goes, now rather than after a commit.
  const neighborOf = (list: readonly ChipFilter[], index: number): HTMLElement | null =>
    focusTarget(neighborTarget(list, index));

  // Focus after a remove or a clear. The chips it names exist once this commit lands.
  useLayoutEffect(() => {
    const target = pendingFocus.current;
    if (target === null) {
      return;
    }
    pendingFocus.current = null;
    focusTarget(target);
  });

  /**
   * The one way into a chip's editor, for a press on its Value and for `edit()` alike. The editor
   * it leaves settles its draft, the field becomes the intent, a ghost of another field goes, and
   * the new editor takes focus, through the popover's `initialFocus` on an opening, and through a
   * focus request when the open popover moves to another chip, since Base UI does not run initial
   * focus again for a new trigger. A press opens or moves the popover through Base UI. From code,
   * the handle opens on the chip. `handle.open(id)` throws for a trigger id nothing registered, in
   * `popupHandle.ts`, so code enters only a chip whose Value is mounted.
   */
  const enterEditor = (
    fieldId: string,
    via: "press" | "code",
    valueId = latestOf(values.current, fieldId)?.id
  ) => {
    if (valueId === undefined) {
      return;
    }
    applyDrafts();
    const closesOpenChip = via === "press" && valueHandle.isOpen && openerId === valueId;
    // A closing press keeps the current request through the exit, so no reveal runs and the strip
    // stays where it is.
    if (!closesOpenChip) {
      setEditRequest({ fieldId, valueId });
    }
    setIntent({ field: fieldId, owner: "value", queued: false });
    setGhost((current) => (current?.id === fieldId ? current : null));
    // When `close()` ran earlier in the same tick, the popover never renders closed, and Base UI runs
    // no initial focus then either. The DOM says whether it still shows, since `editing` is stale in a
    // callback an earlier render made.
    const shown = [...overlays.current.value].some((popup) => popup.hasAttribute("data-open"));
    setFocusRequest(valueHandle.isOpen || shown ? editKey(fieldId) : null);
    if (via === "code") {
      valueHandle.open(valueId);
    }
  };

  // Base UI anchors an overlay to the part it opened from and returns focus there. When that part's Bar
  // unmounts, the open overlay moves to the same part in another Bar.
  useLayoutEffect(() => {
    followOpener.current = {
      menu: () => {
        const trigger = latestTrigger();
        if (menuHandle.isOpen && trigger !== undefined) menuHandle.open(trigger.id);
      },
      value: () => {
        if (!valueHandle.isOpen || editing === null) return;
        if (latestOf(values.current, editing) === undefined) return;
        // The popover's Viewport mounts the editor again for a new trigger. A number or date field
        // writes what was typed on blur, as it does when a press moves the popover to another chip.
        for (const popup of overlays.current.value) {
          const active = activeElementFrom(popup);
          if (isHTMLElement(active) && popup.contains(active)) active.blur();
        }
        enterEditor(editing, "code");
      },
    };
  });

  // The popover anchors to the edited chip, and the bar's strip may hide it, so the chip scrolls
  // into view once the commit that anchors the popover to it lands. A scroll before that commit
  // would take an open popover out of the strip with the chip it leaves, and miss a draft the
  // move settles that widens a chip. Scrolling a chip wider than the strip can leave its Value
  // clipped, so the Value scrolls into view after it. The scroll is instant, since the popover's
  // glide is the motion. Each request reveals once. An Activity that hides and shows the filter
  // runs this effect again, and the strip then stays where the user scrolled it. Only an element
  // with a layout box scrolls. A request with neither box, such as one made as the Bar hid, stays
  // pending until this effect finds a target with a layout box or the editor closes.
  const revealedRequest = useRef<typeof editRequest>(null);
  useLayoutEffect(() => {
    if (editRequest === null || editRequest === revealedRequest.current) {
      return;
    }
    const { fieldId, valueId } = editRequest;
    for (const element of [chipElement(fieldId), withId(values.current, valueId)?.element]) {
      if (element != null && element.getClientRects().length > 0) {
        // `edit()` during a held press would otherwise reveal the chip against the held widths.
        for (const press of pressHolds.current) {
          press.releaseHold();
        }
        element.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
        revealedRequest.current = editRequest;
      }
    }
  }, [editRequest, chipElement]);

  const activeField = intent?.field ?? null;
  // The latest callback, so an inline one that sets the host's state never loops. It hears each
  // change of the active field once, and nothing on mount.
  const activeFieldListener = useRef(onActiveFieldChange);
  useLayoutEffect(() => {
    activeFieldListener.current = onActiveFieldChange;
  });
  const reportedField = useRef(activeField);
  useEffect(() => {
    if (reportedField.current !== activeField) {
      reportedField.current = activeField;
      activeFieldListener.current?.(activeField);
    }
  }, [activeField]);

  /**
   * Replaces the add menu's field list with a field's editor, which takes focus as it mounts. An
   * open value submenu unmounts with the field list without reporting a close.
   */
  const drill = (fieldId: string, origin: "list" | "edit") => {
    setDrilled(fieldId);
    setDrillOrigin(origin);
    setReturnTo(null);
    setIntent({ field: fieldId, owner: "menu", queued: false });
    setFocusRequest(drillKey(fieldId));
  };

  /** Opens the add menu on a drilled field, or queues the drill when Base UI ignores the open. */
  const openMenuOn = (fieldId: string) => {
    // Without a mounted Trigger the menu has no anchor, and Base UI throws for the unknown id.
    menuHandle.open(latestTrigger()?.id ?? "data-table-filter-trigger");
    if (!menuHandle.isOpen && contentRegistered.current) {
      setIntent({ field: fieldId, owner: "menu", queued: true });
    }
  };

  // Base UI's Menu checks a request to open against its last render. When code opened the menu, it
  // ignores another open from code in the same tick as a `close()`, since it last rendered open. This
  // effect runs once the close has rendered.
  useLayoutEffect(() => {
    if (intent?.owner !== "menu" || !intent.queued) {
      return;
    }
    const trigger = latestTrigger();
    if (trigger !== undefined) {
      menuHandle.open(trigger.id);
    }
  });

  /**
   * Closes one overlay. An overlay on the page plays an exit, which settles it. One that this tick
   * opened, or whose Content has gone, plays none, so this drops the field it would have shown.
   *
   * @returns Whether an exit follows.
   */
  const closeOverlay = (kind: OverlayKind): boolean => {
    (kind === "menu" ? menuHandle : valueHandle).close();
    if (overlays.current[kind].size > 0) {
      return true;
    }
    if (kind === "menu") {
      setDrilled(null);
    } else {
      setEditRequest(null);
    }
    return false;
  };

  const value: DataTableFilterContextValue = {
    state: { filters, chips, editing, drilled },
    actions: {
      toggle: (fieldId, optionValue) => {
        const field = fields[fieldId];
        if (field?.kind === "boolean") {
          if (optionValue === "true" || optionValue === "false") {
            const picked = optionValue === "true";
            commit((state) => toggleBoolean(state, fieldId, field, picked, firstOperator(field)));
          }
          return;
        }
        if (field?.kind !== "option" && field?.kind !== "multiOption") {
          return;
        }
        const held = heldFor(fieldId);
        commit((state) => toggleOption(state, fieldId, field, optionValue, firstOperator(field), held));
      },
      setValues: (fieldId, operator, values) => {
        const field = fields[fieldId];
        if (field === undefined) {
          return;
        }
        commit((state) => setFilterValues(state, fieldId, field, operator, values));
      },
      setOperator: (fieldId, operator) => {
        const field = fields[fieldId];
        if (field === undefined) {
          return;
        }
        const upper = field.kind === "number" ? facetReader.range(fieldId)?.[1] : undefined;
        const after = findFilter(setFilterOperator(filters, fieldId, field, operator, upper), fieldId);
        // A pick that removes the filter, since none of its values is still an option, is a
        // removal, and focus goes where a removal sends it.
        if (findFilter(filters, fieldId) !== undefined && after === undefined) {
          value.actions.remove(fieldId);
          return;
        }
        // A pick that turns a stale toggle on unmounts the chip's Operator, so focus goes to Remove.
        if (isToggleOn(field, after)) {
          pendingFocus.current = { chip: fieldId, edge: "last" };
        }
        commit((state) => setFilterOperator(state, fieldId, field, operator, upper));
      },
      remove: (fieldId) => {
        discardEditors(fieldId);
        const current = filtersNow();
        if (findFilter(current, fieldId) === undefined) {
          // There is nothing to write. A ghost's editor closed with the discard above, and its finalFocus
          // settles focus. Another field's open editor stays.
          return;
        }
        const shown = chipsOf(current);
        pendingFocus.current = neighborTarget(
          shown,
          shown.findIndex((chip) => chip.id === fieldId)
        );
        commit((state) => removeFilter(state, fieldId));
      },
      clear: () => {
        pendingFocus.current = { trigger: true };
        discardDrafts(null);
        setIntent(null);
        closeOverlay("menu");
        closeOverlay("value");
        commit(() => []);
      },
      edit: (fieldId) => {
        const field = fields[fieldId];
        const current = filtersNow();
        // A toggle that is on has no editor.
        if (field === undefined || isToggleOn(field, findFilter(current, fieldId))) {
          return;
        }
        // A move to another field is an exit for the editor it leaves.
        applyDrafts();
        const shows = (list: readonly ChipFilter[]) => list.some((chip) => chip.id === fieldId);
        // The table can hold a filter whose chip has not rendered yet, as when one handler applies it and
        // edits it. That chip has no Value to open on, so a field without a list opens in the add menu.
        if (shows(chipsOf(current)) && (shows(chips) || latestOf(values.current, fieldId) !== undefined)) {
          // A menu on the page returns focus as its exit ends, so the editor waits for that. A newer
          // edit replaces a waiting one.
          if (closeOverlay("menu")) {
            setIntent({ field: fieldId, owner: "value", queued: true });
            return;
          }
          enterEditor(fieldId, "code");
          return;
        }
        if (isListField(field)) {
          return;
        }
        // The menu can open at once. Its editor takes focus, which the closing popover then leaves there.
        closeOverlay("value");
        drill(fieldId, "edit");
        if (!menuHandle.isOpen) {
          openMenuOn(fieldId);
        }
      },
      close: () => {
        applyDrafts();
        setIntent(null);
        closeOverlay("menu");
        closeOverlay("value");
      },
    },
    meta: {
      fields,
      facets: facetReader,
      timeZone,
      formatOperator: (operator, kind, fieldId) => {
        const key = operatorKey(kind, operator);
        return (
          formatOperator?.(operator, kind, fieldId) ?? (key === undefined ? operator : strings.format(key))
        );
      },
    },
  };

  const internals: DataTableFilterInternals = {
    state: { ...value.state, focusRequest, drillOrigin, returnTo, openCount },
    actions: {
      ...value.actions,
      beginEdit: (fieldId, valueId) => {
        enterEditor(fieldId, "press", valueId);
      },
      drill: (fieldId) => {
        drill(fieldId, "list");
      },
      back: () => {
        applyDrafts();
        setReturnTo(drilled);
        setDrilled(null);
        setIntent((current) => (current?.owner === "menu" ? null : current));
        setFocusRequest(null);
      },
      clearReturnTo: () => {
        setReturnTo(null);
      },
      setOptions: (fieldId, values) => {
        const field = fields[fieldId];
        if (field?.kind !== "option" && field?.kind !== "multiOption") {
          return;
        }
        const held = heldFor(fieldId);
        commit((state) => setOptionValues(state, fieldId, field, values, firstOperator(field), held));
      },
      clearValues: (fieldId) => {
        // An edit that empties the chip being edited keeps it as a ghost, so the popover's anchor
        // and its open list stay.
        commit((state) => removeFilter(state, fieldId));
      },
      setSubmenuOpen: (fieldId, open) => {
        // Base UI reports a submenu that hover opened as opened again on a screen reader's press.
        if (!open || openField() !== fieldId) heldOperator.current = null;
        if (open) {
          setIntent({ field: fieldId, owner: "menu", queued: false });
          return;
        }
        setIntent((current) => (current?.owner === "menu" && current.field === fieldId ? null : current));
      },
      settleMenu: () => {
        setDrilled(null);
        setReturnTo(null);
        setFocusRequest((current) => (current?.startsWith("drill:") === true ? null : current));
        // The menu's own field goes. A queued editor opens now that the menu returned focus, and
        // writes its own record.
        setIntent((current) => (current?.owner === "menu" || current?.queued === true ? null : current));
        if (intent?.owner === "value" && intent.queued) {
          enterEditor(intent.field, "code");
        }
      },
      settleValue: () => {
        // The popover's field goes only while it is still the active one.
        setIntent((current) =>
          current?.owner === "value" && !current.queued && current.field === editing ? null : current
        );
        setEditRequest(null);
        setGhost(null);
        setFocusRequest(null);
      },
      applyDrafts,
      discardEditors,
      noteOpen: (overlay) => {
        setOpenCount((count) => count + 1);
        heldOperator.current = null;
        if (overlay === "menu") {
          // A drill the menu shows again comes back whole: active, and its editor takes focus.
          setIntent((current) => intentOnMenuOpen(current, drilled));
          setFocusRequest((current) => focusOnMenuOpen(current, drilled));
        }
      },
      registerDraft,
      holdWrittenChip,
      registerPressHold,
      registerSegment,
      registerContent,
      registerValueContent,
      registerChip,
      registerValue,
      registerTrigger,
      registerOverlay,
    },
    meta: {
      ...value.meta,
      menuHandle,
      valueHandle,
      locale,
      format: (key, vars) => strings.format(key, vars),
      chipElement,
      hasContent: () => contentRegistered.current,
      hasValueContent: () => valueContentRegistered.current,
      neighborOf,
      focusChipEdge: (chip, edge) => focusTarget({ chip, edge }),
      // The Root counts only the elements it registered, so another Root's overlay never counts
      // as this one's.
      ownsFocus: (kind, active) => {
        const holds = (element: Element | null) =>
          element !== null && containsAcrossShadowRoots(element, active);
        return (
          [...overlays.current[kind]].some(holds) ||
          chips.some((chip) => chip.ghost && holds(chipElement(chip.id)))
        );
      },
    },
  };

  return (
    <DataTableFilterContext value={value}>
      <DataTableFilterInternalContext value={internals}>{children}</DataTableFilterInternalContext>
    </DataTableFilterContext>
  );
}

DataTableFilterRoot.displayName = "DataTableFilter.Root";
