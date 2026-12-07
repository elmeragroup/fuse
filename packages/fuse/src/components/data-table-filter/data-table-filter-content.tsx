"use client";

// The add menu is a Base UI 1.9 filterable Menu, opened by the Trigger through a detached handle.
// Option, multi-option and boolean fields are filterable submenus of checkbox items, ticked live,
// and a boolean toggle is one checkbox row of the field list. Text, number and date fields drill
// in place: the field list gives way to that field's editor in the same popup, which is a
// `dialog` under Menu.FilterProvider (`MenuFilterPopup.tsx`), so form controls may live in it
// outside the `menu` list. Content is the Bar's sibling, not its child,
// because popup key events bubble through the React tree and the toolbar's roving handler must
// never see them.

import { createContext, use, useCallback, useLayoutEffect, useRef, useState } from "react";
import type { ComponentProps, ReactElement, ReactNode, TransitionEvent } from "react";

import { Menu as MenuPrimitive } from "@base-ui/react/menu";

import { dataTableFilterSlots as slots } from "@elmeragroup/fuse-core/components/data-table-filter/data-table-filter-variants";
import { findFilter, isToggleOn } from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import {
  menuGroupLabelClass,
  menuItemClass,
  menuItemIndicatorClass,
  menuItemIndicatorRoomClass,
  menuSeparatorClass,
} from "@elmeragroup/fuse-core/components/overlay/menu-row-classes";
import {
  overlayPositionerClass,
  overlayResizingPopupClass,
} from "@elmeragroup/fuse-core/components/overlay/overlay-classes";
import { switchVariants } from "@elmeragroup/fuse-core/components/switch/switch-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { menuPopupShellClass } from "@elmeragroup/fuse-core/styles/inner-corner/menu";
import { mergeClassName } from "@elmeragroup/fuse-core/styles/merge-class-name";
import { selfFocusRingClass } from "@elmeragroup/fuse-core/styles/utils";

import { useMergedRefs } from "../../hooks/use-merged-refs";
import { CaretRight } from "../../icons/generated/caret-right";
import { Check } from "../../icons/generated/check";
import { MagnifyingGlass } from "../../icons/generated/magnifying-glass";
import { definedProps } from "../../internal/defined-props";
import { finalFocusUnlessMoved } from "../../internal/final-focus";
import { InputGroupAddon, InputGroupPlainInput, InputGroupRoot } from "../input-group/input-group";
import { OverlayPortal } from "../overlay/overlay-portal";
import {
  EditorTargetContext,
  useFilterInternals,
  useOverlayRef,
  ValueListContext,
} from "./data-table-filter-context";
import type { EditorTarget } from "./data-table-filter-context";
import { OptionCount } from "./data-table-filter-editors";
import { DefaultEditor } from "./data-table-filter-value-content";
import type { BooleanFilterField, FilterField, FilterFieldOfKind, FilterOption } from "./filter-fields";
import {
  isListField,
  listSource,
  matchOptions,
  OPTION_LIMIT,
  pickedValues,
  snapshotOrder,
} from "./option-list";
import type { ListField } from "./option-list";
import { closeSubmenuOnBackspace, keepKeysFromToolbar, SearchableMenu } from "./searchable-menu";
import { useContains } from "./use-contains";

type OptionField = FilterFieldOfKind<"option" | "multiOption">;

const switchSlots = switchVariants({ size: "sm" });

/** The menu's query. `Content` provides it beside its filter provider, and `FieldList` reads it. */
const MenuQueryContext = createContext("");

/** The query length from which quick search lists option values across fields. */
const QUICK_SEARCH_MIN = 2;

/** The popup's two morphed dimensions. */
const MORPHED = ["width", "height"] as const;

type Size = Record<(typeof MORPHED)[number], number>;

/** Whether the morph has pinned either dimension inline. */
function pinned(popup: HTMLElement): boolean {
  return MORPHED.some((dimension) => popup.style[dimension] !== "");
}

/**
 * Morphs the popup's width and height when its step changes, from the field list to an editor and
 * back, and only then, so a keystroke that grows or shrinks the list snaps. Base UI measures a
 * popup only when its payload changes, in `usePopupViewport.tsx`, and the menu has none, so this
 * measures the step change itself. It uses a CSS transition, so a change mid-flight retargets. A
 * dimension the central reduced-motion rule leaves out of the transition list is never pinned.
 *
 * @param step - The current step.
 * @returns A ref for the popup and its `transitionend` handler.
 */
function useStepMorph(step: string) {
  // The popup's settled size. The menu opens and filters without rendering this part again, so a
  // ResizeObserver attached as the popup mounts keeps it current. It reports after layout, so at a
  // step change the effect below still reads the size from before the change.
  const lastSize = useRef<Size | null>(null);
  const lastStep = useRef(step);
  const popupRef = useRef<HTMLElement | null>(null);
  const ref = useCallback((popup: HTMLElement | null) => {
    popupRef.current = popup;
    lastSize.current = null;
    if (popup === null) {
      return undefined;
    }
    const observer = new ResizeObserver(() => {
      if (!pinned(popup)) {
        lastSize.current = { width: popup.offsetWidth, height: popup.offsetHeight };
      }
    });
    observer.observe(popup);
    return () => {
      observer.disconnect();
    };
  }, []);
  useLayoutEffect(() => {
    const popup = popupRef.current;
    const changed = lastStep.current !== step;
    lastStep.current = step;
    if (popup === null || !changed) {
      return;
    }
    const transitioned = getComputedStyle(popup)
      .transitionProperty.split(",")
      .map((property) => property.trim());
    // The dimensions leave the transition list while the morph measures and pins its start. The
    // field list's width is a length, 18rem, so pinning the start would otherwise run a transition
    // of its own, which the end value then cancels before any `transitionend` releases the pin.
    const ownProperty = popup.style.transitionProperty;
    popup.style.transitionProperty =
      transitioned.filter((property) => !MORPHED.some((dimension) => dimension === property)).join(", ") ||
      "none";
    // A Back right after a drill starts from where the running morph has got to.
    const from = pinned(popup) ? popup.getBoundingClientRect() : lastSize.current;
    for (const dimension of MORPHED) {
      popup.style[dimension] = "";
    }
    const to = { width: popup.offsetWidth, height: popup.offsetHeight } satisfies Size;
    lastSize.current = to;
    // Before the first settled size there is nothing to morph from.
    const start = from ?? to;
    const morphing = MORPHED.filter(
      (dimension) => transitioned.includes(dimension) && Math.abs(start[dimension] - to[dimension]) >= 0.5
    );
    for (const dimension of morphing) {
      popup.style[dimension] = `${String(start[dimension])}px`;
    }
    // Reading the size commits the start values, so the end values transition from them.
    popup.getBoundingClientRect();
    popup.style.transitionProperty = ownProperty;
    for (const dimension of morphing) {
      popup.style[dimension] = `${String(to[dimension])}px`;
    }
  }, [step]);
  // The morph hands each dimension back to the content when it ends, so a later keystroke snaps.
  // Only `transitionend`: a canceled transition is one a newer morph replaced.
  const onTransitionEnd = (event: TransitionEvent<HTMLElement>) => {
    const dimension = MORPHED.find((name) => name === event.propertyName);
    if (event.target === event.currentTarget && dimension !== undefined) {
      event.currentTarget.style[dimension] = "";
    }
  };
  return { ref, onTransitionEnd };
}

/**
 * Props for `DataTableFilter.Content`, which takes Base UI Menu Popup's props except `finalFocus`,
 * since the Root decides where focus goes as the menu closes.
 */
export type DataTableFilterContentProps = Omit<
  ComponentProps<typeof MenuPrimitive.Popup>,
  "children" | "finalFocus"
> & {
  /**
   * The menu's body: `FieldList` and an `Editor` for the in-place drill, each rendering only for
   * its step. Defaults to both, with the default kind editors.
   *
   * The menu searches the fields. An option or multi-option field opens a submenu of its values
   * with their counts, and each tick applies at once. A text, number or date field opens its
   * editor in the same menu, in place of the list, and its value applies as it changes. Back,
   * Escape, or Backspace in an empty text input return to the list with the search kept and that
   * field highlighted. From two typed characters on, the menu also lists matching option values
   * across every field. A list of values shows its first 50 matches and asks for more typing. A
   * tap opens the menu or a submenu without focusing its search, so the on-screen keyboard stays
   * down until the user taps the search.
   */
  children?: ReactNode;
  /** The menu popup's id. Base UI generates one when it is unset. */
  id?: ComponentProps<typeof MenuPrimitive.Popup>["id"];
};

/**
 * The add menu the Trigger opens, named "Add filter". Its field list filters by the search and
 * caps every value list at 50 rows. An option or boolean field opens a submenu of its values,
 * ticked live, and a boolean toggle's row ticks it on and off. A text, number or date field drills
 * in place. Its editor replaces the search and the list, values apply live, and Back, Escape or a
 * fresh Backspace in an empty text input return to the list with the search kept and the field
 * highlighted. The table stays scrollable while it is open.
 */
export function DataTableFilterContent({
  className,
  children,
  onKeyDown,
  onTransitionEnd,
  ref,
  ...props
}: DataTableFilterContentProps): ReactElement {
  const { state, actions, meta } = useFilterInternals("DataTableFilter.Content");
  const { registerContent } = actions;
  useLayoutEffect(registerContent, [registerContent]);
  const [query, setQuery] = useState("");
  const morph = useStepMorph(state.drilled ?? "");
  const popupRef = useRef<HTMLDivElement | null>(null);
  const drilledField = state.drilled === null ? undefined : meta.fields[state.drilled];
  const target: EditorTarget = {
    place: "menu",
    fieldId: state.drilled,
    back: () => {
      // A drill from the field list returns to the row Base UI kept highlighted. A drill that
      // `actions.edit` opened had no list to keep a highlight in, so the search takes the field's
      // name, and Base UI's `autoHighlight` lights its row as the first match.
      if (state.drillOrigin === "edit" && drilledField !== undefined) {
        setQuery(drilledField.label);
      }
      actions.back();
    },
  };
  const { ref: morphRef } = morph;
  const attachPopup = useCallback(
    (popup: HTMLDivElement | null) => {
      popupRef.current = popup;
      return morphRef(popup);
    },
    [morphRef]
  );
  const overlayRef = useOverlayRef(actions.registerOverlay, "menu");
  // A consumer's ref joins the popup ref that drives focus return and the height morph.
  const popupRefs = useMergedRefs(ref, useMergedRefs(attachPopup, overlayRef));
  return (
    <SearchableMenu.Provider filter={null} value={query} onValueChange={setQuery} autoHighlight>
      <MenuPrimitive.Root
        handle={meta.menuHandle}
        // Values apply live, so the table stays scrollable while the menu is open.
        modal={false}
        // Escape, an outside press and Tab close the menu, each an exit for the editor. A press on
        // Clear or Remove ended its session first.
        onOpenChange={(open) => {
          if (open) {
            actions.noteOpen("menu");
          } else {
            actions.applyDrafts();
          }
        }}
        onOpenChangeComplete={(open) => {
          if (!open) {
            actions.settleMenu();
          }
        }}>
        <OverlayPortal portal={MenuPrimitive.Portal}>
          <MenuPrimitive.Positioner
            data-slot="data-table-filter-content-positioner"
            side="bottom"
            align="start"
            sideOffset={4}
            collisionPadding={8}
            className={overlayPositionerClass}>
            <MenuPrimitive.Popup
              ref={popupRefs}
              data-slot="data-table-filter-content"
              data-step={state.drilled === null ? "fields" : "editor"}
              aria-label={meta.format("addFilter")}
              // Focus returns to the Trigger, Base UI's default, unless it already moved to the value
              // popover.
              finalFocus={() =>
                finalFocusUnlessMoved(
                  popupRef.current,
                  (active) => meta.ownsFocus("menu", active),
                  () => true
                )
              }
              className={mergeClassName(
                className,
                selfFocusRingClass,
                overlayResizingPopupClass,
                menuPopupShellClass,
                slots.menu()
              )}
              onKeyDown={(event) => {
                onKeyDown?.(event);
                keepKeysFromToolbar(event);
              }}
              onTransitionEnd={(event) => {
                onTransitionEnd?.(event);
                morph.onTransitionEnd(event);
              }}
              {...props}>
              <MenuQueryContext value={query}>
                <EditorTargetContext value={target}>
                  {children ?? (
                    <>
                      <DataTableFilterFieldList />
                      <DefaultEditor />
                    </>
                  )}
                </EditorTargetContext>
              </MenuQueryContext>
            </MenuPrimitive.Popup>
          </MenuPrimitive.Positioner>
        </OverlayPortal>
      </MenuPrimitive.Root>
    </SearchableMenu.Provider>
  );
}

/** The search group, Fuse's InputGroup around Base UI's Menu.Input, as Command.Input does. */
function MenuSearch({
  label,
  placeholder,
  hidden = false,
  onKeyDown,
  inputRef,
}: {
  readonly label: string;
  readonly placeholder: string;
  readonly hidden?: boolean;
  readonly onKeyDown?: ComponentProps<typeof SearchableMenu.Input>["onKeyDown"];
  readonly inputRef?: (input: HTMLInputElement | null) => void;
}): ReactElement {
  return (
    <div data-slot="data-table-filter-search" hidden={hidden} className={slots.search()}>
      <InputGroupRoot>
        <InputGroupAddon align="inline-start">
          <MagnifyingGlass aria-hidden />
        </InputGroupAddon>
        <SearchableMenu.Input
          ref={inputRef}
          // Safari offers saved logins on a text input it takes for a username, and ignores
          // `autocomplete="off"` there. It leaves search inputs alone.
          type="search"
          aria-label={label}
          placeholder={placeholder}
          // The native cancel button would sit beside the group's own controls.
          render={<InputGroupPlainInput className="[&::-webkit-search-cancel-button]:hidden" />}
          {...definedProps({ onKeyDown })}
        />
      </InputGroupRoot>
    </div>
  );
}

/** Props for `DataTableFilter.FieldList`. */
export type DataTableFilterFieldListProps = {
  /**
   * Content at the foot of every value submenu, below its list, such as a
   * `DataTableFilter.ValuesFooter`. Its `fields` picks the fields whose submenus show it.
   */
  children?: ReactNode;
};

/**
 * The add menu's field step: the field search, one row per field and, from two characters on, a
 * "Values" group of option values across fields, "Status › Pending". Field rows are menu items,
 * and value rows are `menuitemcheckbox` with `aria-checked`. While a field is drilled into, only
 * its search stays mounted, hidden, so the query and Base UI's highlight survive until Back. Its
 * children render at the foot of each value submenu, outside the scrolling list.
 */
export function DataTableFilterFieldList({ children }: DataTableFilterFieldListProps): ReactElement {
  const { state, actions, meta } = useFilterInternals("DataTableFilter.FieldList");
  const query = use(MenuQueryContext);
  const contains = useContains(meta.locale);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const attachSearch = useCallback((input: HTMLInputElement | null) => {
    searchRef.current = input;
  }, []);
  const { returnTo, drillOrigin } = state;
  const { clearReturnTo } = actions;
  // On Back from an in-place editor, focus returns to the search. A search that took the field's
  // name is selected, so typing replaces it.
  useLayoutEffect(() => {
    const search = searchRef.current;
    if (returnTo === null || search === null) {
      return;
    }
    search.focus({ preventScroll: true });
    if (drillOrigin === "edit") {
      search.select();
    }
    clearReturnTo();
  }, [returnTo, drillOrigin, clearReturnTo]);
  const drilled = state.drilled !== null;
  const needle = query.trim();
  const fieldIds = Object.keys(meta.fields).filter((fieldId) => {
    const field = meta.fields[fieldId];
    return field !== undefined && (needle === "" || contains(field.label, needle));
  });

  // Quick search: every option field's values in config order, capped across fields.
  const quick: { readonly fieldId: string; readonly field: OptionField; readonly option: FilterOption }[] =
    [];
  let more = false;
  if (!drilled && needle.length >= QUICK_SEARCH_MIN) {
    for (const [fieldId, field] of Object.entries(meta.fields)) {
      if (more || (field.kind !== "option" && field.kind !== "multiOption")) {
        continue;
      }
      for (const option of field.options) {
        if (!contains(option.label, needle)) {
          continue;
        }
        if (quick.length === OPTION_LIMIT) {
          more = true;
          break;
        }
        quick.push({ fieldId, field, option });
      }
    }
  }

  return (
    <>
      <MenuSearch
        label={meta.format("searchFields")}
        placeholder={meta.format("searchFieldsPlaceholder")}
        hidden={drilled}
        inputRef={attachSearch}
      />
      {drilled ? null : (
        <>
          <SearchableMenu.Empty className={slots.empty()}>{meta.format("noFields")}</SearchableMenu.Empty>
          <SearchableMenu.List data-slot="data-table-filter-fields" className={slots.list()}>
            {fieldIds.map((fieldId) => {
              const field = meta.fields[fieldId];
              if (field === undefined) {
                return null;
              }
              const active = findFilter(state.filters, fieldId) !== undefined;
              if (field.kind === "boolean" && field.toggle === true) {
                return <ToggleItem key={fieldId} fieldId={fieldId} field={field} />;
              }
              return isListField(field) ? (
                <FieldSubmenu key={fieldId} fieldId={fieldId} field={field} active={active}>
                  {children}
                </FieldSubmenu>
              ) : (
                <FieldItem key={fieldId} fieldId={fieldId} field={field} active={active} />
              );
            })}
            {quick.length > 0 ? (
              <MenuPrimitive.Group data-slot="data-table-filter-quick">
                <MenuPrimitive.GroupLabel className={menuGroupLabelClass}>
                  {meta.format("valuesGroup")}
                </MenuPrimitive.GroupLabel>
                {quick.map(({ fieldId, field, option }) => (
                  <ValueItem
                    key={`${fieldId}:${option.value}`}
                    fieldId={fieldId}
                    field={field}
                    option={option}
                    path
                  />
                ))}
              </MenuPrimitive.Group>
            ) : null}
          </SearchableMenu.List>
          <p role="status" data-slot="data-table-filter-narrow" className={slots.narrowHint()}>
            {more ? meta.format("narrowHint") : null}
          </p>
        </>
      )}
    </>
  );
}

/** A field row's icon, label and the dot that says the field already has a filter. */
function FieldRowContent({
  field,
  active,
}: {
  readonly field: FilterField;
  readonly active: boolean;
}): ReactElement {
  return (
    <>
      {field.icon === undefined ? null : (
        <span aria-hidden className="contents text-muted-foreground">
          {field.icon}
        </span>
      )}
      <span className="min-w-0 truncate">{field.label}</span>
      {active ? <span aria-hidden className={slots.activeDot()} /> : null}
    </>
  );
}

/**
 * The item for a text, number or date field, which drills into the field's editor in place. It
 * keeps the menu open, since `closeOnClick` defaults to true on Menu.Item, in `MenuItem.tsx`. It
 * ends with a caret like a submenu row, because it leads to a further step.
 */
function FieldItem({
  fieldId,
  field,
  active,
}: {
  readonly fieldId: string;
  readonly field: FilterField;
  readonly active: boolean;
}): ReactElement {
  const { actions, meta } = useFilterInternals("DataTableFilter.FieldList");
  return (
    <MenuPrimitive.Item
      data-slot="data-table-filter-field"
      data-field={fieldId}
      data-active={active || undefined}
      label={field.label}
      // The dot is decoration, and this says the row edits a filter.
      aria-description={active ? meta.format("filtered") : undefined}
      className={cn(menuItemClass, slots.row())}
      closeOnClick={false}
      onClick={() => {
        actions.drill(fieldId);
      }}>
      <FieldRowContent field={field} active={active} />
      <CaretRight aria-hidden className={active ? "text-muted-foreground" : slots.caret()} />
    </MenuPrimitive.Item>
  );
}

/**
 * The row for a boolean toggle, one checkbox row that ticks the filter on and off, and keeps the
 * menu open, as Menu.CheckboxItem does. A small switch in Switch's look ends the row, in the column
 * where the other rows end with their caret, and the count sits right before it. The switch is a
 * picture of the row's own checked state: two kept-mounted checkbox indicators, the track and the
 * thumb, which carry the item's `data-checked` or `data-unchecked` and are hidden from assistive
 * technology. The row stays the one `menuitemcheckbox`, so the switch has no role, focus or
 * handler. The count is the rows the toggle keeps, also hidden, so the row's name stays the
 * field's.
 */
function ToggleItem({
  fieldId,
  field,
}: {
  readonly fieldId: string;
  readonly field: BooleanFilterField;
}): ReactElement {
  const { state, actions, meta } = useFilterInternals("DataTableFilter.FieldList");
  const counts = meta.facets.counts(fieldId);
  const count = counts === undefined ? undefined : (counts.get("true") ?? 0);
  return (
    <MenuPrimitive.CheckboxItem
      data-slot="data-table-filter-field"
      data-field={fieldId}
      data-toggle=""
      label={field.label}
      checked={isToggleOn(field, findFilter(state.filters, fieldId))}
      onCheckedChange={() => {
        actions.toggle(fieldId, "true");
      }}
      className={cn(menuItemClass, slots.row())}>
      <FieldRowContent field={field} active={false} />
      {count === undefined ? null : <OptionCount count={count} />}
      <MenuPrimitive.CheckboxItemIndicator
        keepMounted
        data-slot="data-table-filter-toggle-switch"
        // The count takes the free space when it shows. Without it the switch does.
        className={cn(switchSlots.root(), count === undefined ? "ms-auto" : undefined)}>
        <MenuPrimitive.CheckboxItemIndicator keepMounted className={switchSlots.thumb()} />
      </MenuPrimitive.CheckboxItemIndicator>
    </MenuPrimitive.CheckboxItem>
  );
}

/**
 * The submenu for an option, multi-option or boolean field, which filters its values with its own
 * query and the shared cap. On a narrow viewport neither inline side fits, so it falls back below
 * its row through `fallbackAxisSide: "end"`, level with the menu's edge and as wide, covering only
 * the rows after its own.
 */
function FieldSubmenu({
  fieldId,
  field,
  active,
  children,
}: {
  readonly fieldId: string;
  readonly field: ListField;
  readonly active: boolean;
  /** The FieldList's children, at the submenu's foot. */
  readonly children: ReactNode;
}): ReactElement {
  const { actions, meta } = useFilterInternals("DataTableFilter.FieldList");
  const [query, setQuery] = useState("");
  // Focus in a value submenu stays the menu's when the menu closes.
  const overlayRef = useOverlayRef(actions.registerOverlay, "menu");
  return (
    <SearchableMenu.Provider filter={null} value={query} onValueChange={setQuery} autoHighlight>
      <MenuPrimitive.SubmenuRoot
        onOpenChange={(open) => {
          actions.setSubmenuOpen(fieldId, open);
        }}>
        <MenuPrimitive.SubmenuTrigger
          data-slot="data-table-filter-field"
          data-field={fieldId}
          data-active={active || undefined}
          label={field.label}
          aria-description={active ? meta.format("filtered") : undefined}
          className={cn(menuItemClass, slots.row(), slots.fieldRow())}>
          <FieldRowContent field={field} active={active} />
          <CaretRight aria-hidden className={active ? "text-muted-foreground" : slots.caret()} />
        </MenuPrimitive.SubmenuTrigger>
        <OverlayPortal portal={MenuPrimitive.Portal}>
          <MenuPrimitive.Positioner
            data-slot="data-table-filter-submenu-positioner"
            // On a wide screen the submenu sits beside the row, 4px out, with its search level with
            // the field row. On a narrow one it sits below the row, 2px down. Either way -4 cancels
            // the menu's 4px padding, so a submenu below its row is flush with the menu's edge.
            sideOffset={({ side }) => (side === "top" || side === "bottom" ? 2 : 4)}
            alignOffset={-4}
            collisionPadding={8}
            collisionAvoidance={{ side: "flip", align: "shift", fallbackAxisSide: "end" }}
            className={overlayPositionerClass}>
            <MenuPrimitive.Popup
              ref={overlayRef}
              data-slot="data-table-filter-options-menu"
              data-field={fieldId}
              // Base UI hands the trigger's label to the list inside, so the dialog names itself.
              aria-label={field.label}
              className={cn(selfFocusRingClass, overlayResizingPopupClass, menuPopupShellClass, slots.menu())}
              onKeyDown={keepKeysFromToolbar}>
              <OptionMenuBody fieldId={fieldId} field={field} query={query}>
                {children}
              </OptionMenuBody>
            </MenuPrimitive.Popup>
          </MenuPrimitive.Positioner>
        </OverlayPortal>
      </MenuPrimitive.SubmenuRoot>
    </SearchableMenu.Provider>
  );
}

/**
 * The submenu's body. It fixes its order as the submenu opens, so a tick never moves a row, and
 * picked values sit first under a separator. Each tick applies at once, and the chip appears in
 * the bar under the open menu. The FieldList's children follow the list, in its value list context.
 */
function OptionMenuBody({
  fieldId,
  field,
  query,
  children,
}: {
  readonly fieldId: string;
  readonly field: ListField;
  readonly query: string;
  readonly children: ReactNode;
}): ReactElement {
  const { state, meta } = useFilterInternals("DataTableFilter.FieldList");
  const picked = pickedValues(field, findFilter(state.filters, fieldId));
  const counts = meta.facets.counts(fieldId);
  const [order] = useState(() =>
    snapshotOrder(listSource(field, { yes: meta.format("yes"), no: meta.format("no") }), picked, counts)
  );
  const contains = useContains(meta.locale);
  const matches = matchOptions(order, query, contains, OPTION_LIMIT);
  const searchLabel = meta.format("searchValues", { field: field.label });
  return (
    <>
      <MenuSearch label={searchLabel} placeholder={searchLabel} onKeyDown={closeSubmenuOnBackspace} />
      <SearchableMenu.Empty className={slots.empty()}>{meta.format("noValues")}</SearchableMenu.Empty>
      <SearchableMenu.List data-slot="data-table-filter-options" className={slots.list()}>
        {matches.pinned.length > 0 ? (
          <MenuPrimitive.Group data-group="pinned">
            {matches.pinned.map((option) => (
              <ValueItem key={option.value} fieldId={fieldId} field={field} option={option} pinned />
            ))}
            {matches.rest.length > 0 ? <MenuPrimitive.Separator className={menuSeparatorClass} /> : null}
          </MenuPrimitive.Group>
        ) : null}
        {matches.rest.map((option) => (
          <ValueItem key={option.value} fieldId={fieldId} field={field} option={option} />
        ))}
      </SearchableMenu.List>
      <p role="status" data-slot="data-table-filter-narrow" className={slots.narrowHint()}>
        {matches.more ? meta.format("narrowHint") : null}
      </p>
      <ValueListContext value={{ fieldId, field, order, query, contains }}>{children}</ValueListContext>
    </>
  );
}

/**
 * One option value, a `menuitemcheckbox` with `aria-checked`. A checkbox and not a radio, because
 * a second pick adds a value, `is` becoming `is any of`, and never replaces the first. It stays
 * open on a press, Menu.CheckboxItem's default. The count is hidden from assistive technology, so
 * the row's name stays "Paid".
 */
function ValueItem({
  fieldId,
  field,
  option,
  pinned = false,
  path = false,
}: {
  readonly fieldId: string;
  readonly field: ListField;
  readonly option: FilterOption;
  readonly pinned?: boolean;
  /** A quick-search row, "Status › Pending", named "Status Pending". */
  readonly path?: boolean;
}): ReactElement {
  const { state, actions, meta } = useFilterInternals("DataTableFilter.FieldList");
  const picked = pickedValues(field, findFilter(state.filters, fieldId));
  const counts = meta.facets.counts(fieldId);
  const count = counts === undefined ? undefined : (counts.get(option.value) ?? 0);
  return (
    <MenuPrimitive.CheckboxItem
      data-slot="data-table-filter-option"
      data-quick={path || undefined}
      data-field={fieldId}
      data-value={option.value}
      data-pinned={pinned || undefined}
      data-zero={count === 0 || undefined}
      label={path ? `${field.label} ${option.label}` : option.label}
      checked={picked.includes(option.value)}
      onCheckedChange={() => {
        actions.toggle(fieldId, option.value);
      }}
      className={cn(menuItemClass, menuItemIndicatorRoomClass, slots.row(), slots.option())}>
      <MenuPrimitive.CheckboxItemIndicator render={<span className={menuItemIndicatorClass} />}>
        <Check aria-hidden />
      </MenuPrimitive.CheckboxItemIndicator>
      {option.icon === undefined ? null : (
        <span aria-hidden className="contents">
          {option.icon}
        </span>
      )}
      <span className="min-w-0 truncate">
        {path ? (
          <>
            <span className={slots.pathSeparator()}>{field.label}</span>
            <span aria-hidden className={slots.pathSeparator()}>
              {" ›"}
            </span>{" "}
          </>
        ) : null}
        {option.label}
      </span>
      {count === undefined ? null : <OptionCount count={count} />}
    </MenuPrimitive.CheckboxItem>
  );
}

DataTableFilterContent.displayName = "DataTableFilter.Content";
DataTableFilterFieldList.displayName = "DataTableFilter.FieldList";
