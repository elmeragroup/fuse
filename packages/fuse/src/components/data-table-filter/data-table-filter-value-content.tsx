"use client";

// The value popover is one Base UI Popover from a handle, shared by every chip. Each chip's Value is
// a detached trigger of it, so the editors are written once, and a press on another chip's Value
// while it is open moves the popover there instead of opening a second one. `Editor` lives here
// too. The popover renders it for a chip, and the add menu renders the same part in place for a
// drilled field.

import { use, useCallback, useId, useLayoutEffect, useRef, useState } from "react";
import type { ComponentProps, KeyboardEvent, ReactElement, ReactNode } from "react";

import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { Select as SelectPrimitive } from "@base-ui/react/select";

import { dataTableFilterSlots as slots } from "@elmeragroup/fuse-core/components/data-table-filter/data-table-filter-variants";
import {
  changeDraftOperator,
  draftFor,
  draftWrite,
  followFilter,
} from "@elmeragroup/fuse-core/components/data-table-filter/editor-draft";
import type {
  DraftValues,
  EditorDraft,
} from "@elmeragroup/fuse-core/components/data-table-filter/editor-draft";
import type {
  FilterOperator,
  FilterValue,
} from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import {
  filterValuesEqual,
  findFilter,
  isToggleOn,
  toFilterValue,
} from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import { isListField } from "@elmeragroup/fuse-core/components/data-table-filter/option-list";
import {
  overlayPositionerClass,
  overlayResizingPopupClass,
} from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import { resolveFocusTarget } from "@elmeragroup/fuse-core/dom/data-table-filter/filter-focus";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { popoverShellClass } from "@elmeragroup/fuse-core/styles/inner-corner/popover";
import { mergeClassName } from "@elmeragroup/fuse-core/styles/merge-class-name";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import { useMergedRefs } from "../../hooks/use-merged-refs";
import { useRenderAdjustedState } from "../../hooks/use-render-adjusted-state";
import { CaretDown } from "../../icons/generated/caret-down";
import { CaretLeft } from "../../icons/generated/caret-left";
import { definedProps } from "../../internal/defined-props";
import { finalFocusUnlessMoved } from "../../internal/final-focus";
import { Button } from "../button/button";
import { OverlayPortal } from "../overlay/overlay-portal";
import { SelectRoot } from "../select/select";
import {
  drillKey,
  editKey,
  EditorTargetContext,
  useFilterInternals,
  useOverlayRef,
} from "./data-table-filter-context";
import type { EditorTarget, OverlayKind } from "./data-table-filter-context";
import { EditorContext, useCompositionGuard } from "./data-table-filter-editor-context";
import type { EditorContextValue } from "./data-table-filter-editor-context";
import {
  DataTableFilterDateEditor,
  DataTableFilterNumberEditor,
  DataTableFilterOptionEditor,
  DataTableFilterTextEditor,
} from "./data-table-filter-editors";
import { DataTableFilterCompositionError } from "./data-table-filter-error";
import type { FilterField } from "./filter-fields";
import { OperatorOptions, useOperatorItems } from "./operator-options";

/**
 * Props for `DataTableFilter.ValueContent`, which takes Base UI Popover Popup's props except
 * `initialFocus` and `finalFocus`, since the Root decides where focus goes as the popover opens and
 * closes.
 */
export type DataTableFilterValueContentProps = Omit<
  ComponentProps<typeof PopoverPrimitive.Popup>,
  "children" | "initialFocus" | "finalFocus"
> & {
  /** The content that replaces the editor. `useDataTableFilter().state.editing` names the edited field. */
  children?: ReactNode;
};

/**
 * The value popover every chip's Value opens, anchored below the whole chip at a fixed width. The
 * editor's title names it. Focus moves to the editor's first control as it opens and back to the
 * chip's Value as it closes. A ghost chip's focus goes to its neighbor instead, since the ghost
 * leaves. A press on another chip's Value moves the popover there. The popover closes when the app
 * removes its filter from the table. The popover glides, its height morphs and the editors
 * cross-fade.
 */
export function DataTableFilterValueContent({
  className,
  children,
  ref,
  ...props
}: DataTableFilterValueContentProps): ReactElement {
  const { state, actions, meta } = useFilterInternals("DataTableFilter.ValueContent");
  const { registerValueContent } = actions;
  useLayoutEffect(registerValueContent, [registerValueContent]);
  const popupRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useOverlayRef(actions.registerOverlay, "value");
  // A consumer's ref joins the popup ref that initial focus and focus return read.
  const popupRefs = useMergedRefs(ref, useMergedRefs(popupRef, overlayRef));
  const field = state.editing === null ? undefined : meta.fields[state.editing];
  // The popover anchors to the whole chip, while focus return and aria-expanded follow the Value that opened
  // it. Base UI 1.9 resolves a function anchor once per mount (`useAnchorPositioning.ts`), so the
  // element itself is passed, and a move to another chip anchors anew and glides. The chip
  // registered its element before the press that set `editing`.
  const anchor = state.editing === null ? null : meta.chipElement(state.editing);
  const target: EditorTarget = { place: "popover", fieldId: state.editing };
  const edited = state.chips.find((chip) => chip.id === state.editing);
  // The chips as they last stood with the edited one, whose neighbor takes focus once the app
  // removes its filter.
  const drawn = useRef(state.chips);
  useLayoutEffect(() => {
    if (edited !== undefined) {
      drawn.current = state.chips;
    }
  });
  return (
    <PopoverPrimitive.Root
      handle={meta.valueHandle}
      // Escape, an outside press and Tab close the popover, each an exit for the editor. A press
      // on Clear or Remove ended its session first.
      onOpenChange={(open) => {
        if (open) {
          actions.noteOpen("value");
        } else {
          actions.applyDrafts();
        }
      }}
      onOpenChangeComplete={(open) => {
        if (!open) {
          actions.settleValue();
        }
      }}>
      <OverlayPortal portal={PopoverPrimitive.Portal}>
        <PopoverPrimitive.Positioner
          data-slot="data-table-filter-positioner"
          side="bottom"
          align="start"
          sideOffset={4}
          collisionPadding={8}
          {...definedProps({ anchor: anchor ?? undefined })}
          className={cn(overlayPositionerClass, slots.positioner())}>
          <PopoverPrimitive.Popup
            ref={popupRefs}
            data-slot="data-table-filter-value-content"
            data-kind={field?.kind}
            // Base UI runs this again when another chip's Value takes over the open popover. The
            // Viewport then still holds the previous editor beside the current one, so the search
            // starts in the current one, or focus would land on a control about to unmount.
            initialFocus={() => {
              const popup = popupRef.current;
              if (popup === null) {
                return true;
              }
              const current = popup.querySelector<HTMLElement>("[data-current]") ?? popup;
              return resolveFocusTarget(current) ?? true;
            }}
            finalFocus={() =>
              finalFocusUnlessMoved(
                popupRef.current,
                (active) => meta.ownsFocus("value", active),
                () => {
                  // A ghost chip unmounts once this closes, so its focus goes to a neighbor.
                  const index = state.chips.findIndex((chip) => chip.ghost);
                  if (index !== -1) {
                    return meta.neighborOf(state.chips, index) ?? true;
                  }
                  if (edited === undefined) {
                    const left = drawn.current.filter(
                      ({ id }) => id === state.editing || state.chips.some((chip) => chip.id === id)
                    );
                    const place = left.findIndex(({ id }) => id === state.editing);
                    return meta.neighborOf(left, place) ?? true;
                  }
                  // A toggle a pick turned on loses its Value once this closes, so focus goes to Remove.
                  return isToggleOn(edited.field, edited.value)
                    ? (meta.focusChipEdge(edited.id, "last") ?? true)
                    : true;
                }
              )
            }
            className={mergeClassName(
              className,
              selfFocusRingClass,
              overlayResizingPopupClass,
              popoverShellClass,
              slots.content()
            )}
            {...props}>
            <PopoverPrimitive.Viewport data-slot="data-table-filter-viewport" className={slots.viewport()}>
              <EditorTargetContext value={target}>{children ?? <DefaultEditor />}</EditorTargetContext>
            </PopoverPrimitive.Viewport>
          </PopoverPrimitive.Popup>
        </PopoverPrimitive.Positioner>
      </OverlayPortal>
    </PopoverPrimitive.Root>
  );
}

/** What `<DataTableFilter.ValueContent />` renders without children. */
export function DefaultEditor(): ReactElement {
  return (
    <DataTableFilterEditor>
      <DataTableFilterOptionEditor />
      <DataTableFilterTextEditor />
      <DataTableFilterNumberEditor />
      <DataTableFilterDateEditor />
    </DataTableFilterEditor>
  );
}

/** Props for `DataTableFilter.Editor`. */
export type DataTableFilterEditorProps = ComponentProps<"div"> & {
  /**
   * The kind editors, such as `DataTableFilter.OptionEditor` and `DataTableFilter.DateEditor`.
   * Each renders only for its own kinds, so list one for every kind the Root's fields use.
   */
  children?: ComponentProps<"div">["children"];
};

/**
 * A field's editor in whichever overlay renders it, the value popover for a chip or the add menu
 * in place of its field list. Its header holds the field's name and, for text, number and date
 * fields, the operator. In the add menu it also starts with a Back button, it is a group named by
 * its title, and it keeps every key but Tab from the menu. A move to another field mounts it fresh.
 */
export function DataTableFilterEditor({
  className,
  children,
  ...props
}: DataTableFilterEditorProps): ReactElement | null {
  const { state, meta } = useFilterInternals("DataTableFilter.Editor");
  const target = use(EditorTargetContext);
  if (target === null) {
    throw new DataTableFilterCompositionError("DataTableFilter.Editor", "outside-overlay");
  }
  const { fieldId } = target;
  const field = fieldId === null ? undefined : meta.fields[fieldId];
  if (fieldId === null || field === undefined) {
    return null;
  }
  const key = target.place === "menu" ? drillKey(fieldId) : editKey(fieldId);
  return (
    // Keyed by the overlay's open too, so every open starts a fresh editing session.
    <EditorFrame
      key={`${key}:${String(state.openCount)}`}
      fieldId={fieldId}
      field={field}
      focusKey={key}
      target={target}
      className={className}
      {...props}>
      {children}
    </EditorFrame>
  );
}

/**
 * Keeps keys typed in the menu's in-place editor inside it. The menu popup's own handlers would
 * take them otherwise. Its list navigation, in `useListNavigation.ts`, prevents Home and End and
 * moves its highlight on the arrows. Its dismissal, in `useDismiss.ts`, closes the whole menu on
 * Escape, and the toolbar relay takes the rest. All of them sit on the popup or the
 * document, so a stop at the editor reaches them first. A popup inside the editor, such as the
 * operator's Select, stops its own Escape before this sees it. Escape goes back to the field list.
 * Tab passes, so focus moves on and leaves the menu as it does from the search.
 */
function keepKeysInEditor(event: KeyboardEvent<HTMLDivElement>, back: () => void, composing: boolean): void {
  if (event.key === "Tab") {
    return;
  }
  if (event.key === "Escape" && !composing) {
    event.preventDefault();
    back();
  }
  event.stopPropagation();
}

function EditorFrame({
  fieldId,
  field,
  focusKey,
  target,
  className,
  children,
  onKeyDown,
  onCompositionStart,
  onCompositionEnd,
  ...props
}: DataTableFilterEditorProps & {
  readonly fieldId: string;
  readonly field: FilterField;
  readonly focusKey: string;
  readonly target: EditorTarget;
}): ReactElement {
  const { state, actions, meta } = useFilterInternals("DataTableFilter.Editor");
  const titleId = useId();
  const filter = findFilter(state.filters, fieldId);
  const range = meta.facets.range(fieldId);
  const [draft, setDraftState] = useRenderAdjustedState<EditorDraft>(() => draftFor(field, filter, range));
  // Keep the draft object on its own write so a second exit still sees it as settled.
  const [seenFilter, setSeenFilter] = useState(filter);
  // The filters this session wrote that the table does not show yet, oldest first, `undefined` for
  // a removal. A host can apply a write in a later render, after the user has edited further.
  const [unshown, setUnshown] = useRenderAdjustedState<readonly (FilterValue | undefined)[]>([]);
  const decision = followFilter(field.kind, draft, seenFilter, filter);
  if (decision !== "filterUnchanged") {
    const shown = unshown.findIndex((write) => filterValuesEqual(write, filter));
    setSeenFilter(filter);
    // A host may skip a write that a later one replaced. A filter from elsewhere ends them all.
    setUnshown(shown === -1 ? [] : unshown.slice(shown + 1));
    if (decision === "replaceDraft" && shown === -1) setDraftState(draftFor(field, filter, range));
  }
  // The editor owns its draft and its one commit. Event handlers read the latest draft from here,
  // written at once by setDraft, so a value committed in the same event as its change settles.
  const latest = useRef({ draft, filter, range, unshown });
  useLayoutEffect(() => {
    latest.current = { draft, filter, range, unshown };
  });
  // The draft the last settle consumed, so a second exit path for the same draft writes nothing.
  const settled = useRef<EditorDraft | null>(null);
  // The editing session. A Clear, a Remove or the app removing the filter ends it, and closes the
  // overlay that holds the editor. No settle or commit from an ended session writes, such as a
  // focused field's blur as it closes.
  const ended = useRef(false);
  const write = useCallback(
    (next: EditorDraft) => {
      latest.current = { ...latest.current, draft: next };
      setDraftState(next);
    },
    [setDraftState]
  );
  const setDraft = useCallback(
    (next: DraftValues) => {
      if (ended.current) {
        return;
      }
      write({ operator: next.operator, values: next.values, edited: true });
    },
    [write]
  );
  const updateDraft = useCallback(
    (change: (current: DraftValues) => DraftValues) => {
      setDraft(change(latest.current.draft));
    },
    [setDraft]
  );
  const { registerDraft, holdWrittenChip } = actions;
  // The Root recreates its actions on every render, so settle reads the latest one. Its own
  // identity never changes, so a host's re-render never restarts the text editor's pause.
  const setValues = useRef(actions.setValues);
  useLayoutEffect(() => {
    setValues.current = actions.setValues;
  });
  const settle = useCallback(() => {
    const current = latest.current;
    if (ended.current || settled.current === current.draft) {
      return;
    }
    settled.current = current.draft;
    const writeOver = (applied: FilterValue | undefined) =>
      draftWrite(field.kind, current.draft, applied, current.range);
    // A draft back at the applied filter still has to replace a write the table does not show yet.
    const next =
      writeOver(current.filter) ??
      (current.unshown.length === 0 ? undefined : writeOver(current.unshown.at(-1)));
    if (next !== undefined) {
      // No values make no filter value, as they remove the filter.
      const written = toFilterValue(field.kind, next.operator, next.values) ?? undefined;
      const unshown = [...current.unshown, written];
      latest.current = { ...current, unshown };
      setUnshown(unshown);
      holdWrittenChip(fieldId);
      setValues.current(fieldId, next.operator, next.values);
    }
  }, [field.kind, fieldId, holdWrittenChip, setUnshown]);
  const commitDraft = useCallback(
    (change: (current: DraftValues) => DraftValues) => {
      updateDraft(change);
      settle();
    },
    [updateDraft, settle]
  );
  const discard = useCallback(() => {
    ended.current = true;
    settled.current = latest.current.draft;
  }, []);
  useLayoutEffect(
    () => registerDraft(focusKey, { settle, discard }),
    [registerDraft, focusKey, settle, discard]
  );
  const changeOperator = (operator: FilterOperator) => {
    const current = latest.current;
    if (ended.current) {
      return;
    }
    write(changeDraftOperator(field.kind, current.draft, operator, current.range));
    settle();
  };
  const back = target.place === "menu" ? target.back : undefined;
  const composition = useCompositionGuard();
  const editor: EditorContextValue = {
    fieldId,
    field,
    filter,
    draft,
    setDraft,
    updateDraft,
    commitDraft,
    settle,
    changeOperator,
    focusKey,
    back,
    isComposing: composition.isComposing,
  };
  const operatorInHeader = !isListField(field);
  const title = (
    <>
      {field.icon === undefined ? null : (
        <span aria-hidden className="contents">
          {field.icon}
        </span>
      )}
      <span className={slots.titleText()}>{field.label}</span>
    </>
  );
  return (
    <EditorContext value={editor}>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- unless a caller gives it a tabIndex, the group only receives key and composition events bubbling from the editor's controls */}
      <div
        data-slot="data-table-filter-editor"
        data-kind={field.kind}
        data-place={target.place}
        // A group of the editor's controls. In the menu it is named by its title inside the "Add
        // filter" dialog. In the popover the dialog itself takes its name from the title.
        role="group"
        {...definedProps({ "aria-labelledby": back === undefined ? undefined : titleId })}
        className={cn(slots.editor(), back === undefined ? undefined : slots.menuEditor(), className)}
        // The consumer's handlers run first, then the part's own, as everywhere in Fuse.
        onCompositionStart={(event) => {
          onCompositionStart?.(event);
          composition.onCompositionStart();
        }}
        onCompositionEnd={(event) => {
          onCompositionEnd?.(event);
          composition.onCompositionEnd();
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (back !== undefined && !event.isPropagationStopped()) {
            keepKeysInEditor(event, back, composition.isComposing(event));
          }
        }}
        {...props}>
        <div data-slot="data-table-filter-header" className={slots.header()}>
          {back === undefined ? (
            <PopoverPrimitive.Title className={slots.title()}>{title}</PopoverPrimitive.Title>
          ) : (
            <>
              <Button
                data-slot="data-table-filter-back"
                variant="ghost"
                size="icon-sm"
                aria-label={meta.format("back")}
                className={slots.back()}
                onClick={back}
                // Shift+Tab from Back, the editor's first control, closes the menu, as Shift+Tab
                // from the search does (`useMenuFilterKeyDown.ts`). Left to the browser it would
                // move focus to the Trigger with the menu still open, since focus-out never closes
                // a popup when focus returns to the element it came from
                // (`FloatingFocusManager.tsx`).
                onKeyDown={(event) => {
                  if (event.key === "Tab" && event.shiftKey) {
                    event.preventDefault();
                    actions.close();
                  }
                }}>
                <CaretLeft aria-hidden />
              </Button>
              <span id={titleId} className={slots.title()}>
                {title}
              </span>
            </>
          )}
          {operatorInHeader ? (
            <EditorOperator editor={editor} host={target.place === "menu" ? "menu" : "value"} />
          ) : null}
        </div>
        {/* The body scrolls under a still header when a tall editor, such as a calendar, meets
            the popup's height cap. */}
        <div data-slot="data-table-filter-editor-body" className={slots.editorBody()}>
          {children}
        </div>
      </div>
    </EditorContext>
  );
}

/**
 * The header's operator for text, number and date fields. It lists the operators the field
 * allows, and the operator decides the editor's shape, one value or a range. A pick converts the
 * editor's current draft, typed text included, and applies the pair in one write. An untouched
 * draft only changes shape. Its trigger has the chip operator's face, a ghost Fuse Button.
 */
function EditorOperator({
  editor,
  host,
}: {
  readonly editor: EditorContextValue;
  /** The overlay that holds the editor, which focus in the operator's popup stays with. */
  readonly host: OverlayKind;
}): ReactElement {
  const { actions, meta } = useFilterInternals("DataTableFilter.Editor");
  const overlayRef = useOverlayRef(actions.registerOverlay, host);
  const { field, draft } = editor;
  const items = useOperatorItems(
    "DataTableFilter.Editor",
    field,
    editor.fieldId,
    editor.filter,
    draft.operator
  );
  return (
    <SelectRoot<FilterOperator>
      items={items}
      value={draft.operator}
      modal={false}
      onValueChange={(operator) => {
        if (operator !== null) {
          editor.changeOperator(operator);
        }
      }}>
      <SelectPrimitive.Trigger
        data-slot="data-table-filter-editor-operator"
        aria-label={meta.format("operatorLabel", { field: field.label })}
        render={<Button variant="ghost" size="sm" />}
        className={slots.headerOperator()}>
        <SelectPrimitive.Value />
        <CaretDown data-icon="inline-end" aria-hidden />
      </SelectPrimitive.Trigger>
      <OperatorOptions ref={overlayRef} items={items} align="end" />
    </SelectRoot>
  );
}

DataTableFilterValueContent.displayName = "DataTableFilter.ValueContent";
DataTableFilterEditor.displayName = "DataTableFilter.Editor";
