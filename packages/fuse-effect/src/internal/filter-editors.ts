/**
 * DataTableFilter's editors, which the add menu draws in place of its field list and the value
 * popover draws for a chip: a header with the field's name and, for a text, number or date field,
 * its operator list, over the kind's body. An option, multi-option or boolean field edits a list
 * whose picks apply at once. A text, number or date field edits a draft in the filter's State that
 * settles into one write on each of React Fuse's exit paths.
 */
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Component from "effect/ui/Component";
import * as Mount from "effect/ui/Mount";
import type * as View from "effect/ui/View";

import { dataTableFilterSlots as slots } from "@elmeragroup/fuse-core/components/data-table-filter/data-table-filter-variants";
import { stepBounds, TEXT_PAUSE_MS } from "@elmeragroup/fuse-core/components/data-table-filter/editor-draft";
import type { DraftValues } from "@elmeragroup/fuse-core/components/data-table-filter/editor-draft";
import {
  filterValuesEqual,
  findFilter,
  isFiniteNumber,
  isFilterValue,
  targetOf,
} from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import type { FilterValue } from "@elmeragroup/fuse-core/components/data-table-filter/filter-model";
import { isListField, pickedValues } from "@elmeragroup/fuse-core/components/data-table-filter/option-list";
import type { ListField } from "@elmeragroup/fuse-core/components/data-table-filter/option-list";
import { activeElementFrom } from "@elmeragroup/fuse-core/dom/active-element";
import { resolveFocusTarget } from "@elmeragroup/fuse-core/dom/data-table-filter/filter-focus";
import { isElement, isHTMLElement, isHTMLElementNamed } from "@elmeragroup/fuse-core/dom/dom-node";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { Button } from "../button";
import { Combobox } from "../combobox";
import type { ComboboxParts } from "../combobox";
import { Field as FuseField } from "../field";
import { CaretDown, CaretLeft, MagnifyingGlass } from "../icons";
import { InputGroup } from "../input-group";
import { Kbd } from "../kbd";
import { NumberField } from "../number-field";
import { Slider } from "../slider";
import { isComposingKey } from "./composing-key";
import { listenerMount, onceMount } from "./element-mount";
import { GHOST_BUTTON_MARKS, ghostTriggerButton } from "./filter-bar";
import type { FilterContext } from "./filter-context";
import { drawDateEditor } from "./filter-date-editor";
import { FIRST, keepEnterFromForm, rangeOf } from "./filter-editor-shared";
import type { EditorPlace } from "./filter-editor-shared";
import type { Field, FilterIcon, NumberField as NumberFieldConfig, TextField } from "./filter-fields";
import { drawValuesFooter } from "./filter-footer";
import { Intent, shownDraft } from "./filter-state";
import type { Session } from "./filter-state";
import { drawCount, drawOperatorSelect, takeListOrder, valueListOf } from "./filter-value-list";
import { drawInputGroupRoot } from "./input-group-root";
import { isList } from "./readonly-array";
import type { TagBuilder } from "./styled";

/** What `drawEditor` takes. */
export type EditorOptions<Row> = EditorPlace & {
  readonly session: Session;
  readonly field: Field<Row>;
};

/**
 * Focuses an editor's first control as it mounts, the control marked `data-dtf-initial-focus`,
 * else the first that takes focus, as React Fuse's focus request does. A new editor mounts anew,
 * so each opening and each move to another field focuses once.
 */
const FocusOnMount = onceMount("Fuse.DataTableFilter.FocusEditor", (body) => {
  resolveFocusTarget(body)?.focus({ preventScroll: true });
});

/**
 * Highlights the option editor's first shown value as the editor takes focus, as Base UI's inline
 * Combobox does as it mounts, so Enter right after the opening unticks or ticks that value. The
 * kit's inline list has no prop that seeds a highlight, so the editor sends its search one ArrowDown,
 * the key that highlights the first row, while the list shows a row and highlights none.
 */
const HighlightFirstValue = listenerMount("Fuse.DataTableFilter.HighlightFirstValue", (editor) => {
  const input = editor.querySelector('input[role="combobox"]');
  const view = editor.ownerDocument.defaultView;
  if (!isHTMLElementNamed(input, "input") || view === null) return () => undefined;
  const highlight = () => {
    input.removeEventListener("focus", highlight);
    if (input.hasAttribute("aria-activedescendant") || editor.querySelector('[role="option"]') === null)
      return;
    input.dispatchEvent(
      new view.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true })
    );
  };
  if (activeElementFrom(input) === input) highlight();
  else input.addEventListener("focus", highlight);
  return () => {
    input.removeEventListener("focus", highlight);
  };
});

/**
 * An editor's keys as they bubble to it. Enter in its inputs submits no form around the filter, as
 * `keepEnterFromForm` says. While `active`, in a drilled editor in the add menu, an Escape that no
 * control canceled goes back to the field list, where the kit's menu would close on it. It sends one
 * value per such Escape. It is not active while the editor's operator list is open, which closes on
 * its own Escape first. It leaves an input method's key, and a key inside a layer the editor holds,
 * such as the consumer's date picker in `dateEditor`, so that layer closes on its own Escape. The
 * browser closes a native layer itself, so the editor keeps its Escape from the document, where the
 * kit's menu would close on it too.
 */
const EditorKeys = Mount.makeStream(
  "Fuse.DataTableFilter.EditorKeys",
  { args: { active: Schema.Boolean } },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a builder's mount has no node type, so the mount narrows the host node itself
  (editor: unknown, args, changes) => {
    if (!isHTMLElement(editor)) return Stream.empty;
    let latest = args;
    const escapes = Stream.callback<void>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const listening = new AbortController();
          const onKeyDown = (event: KeyboardEvent) => {
            keepEnterFromForm(event);
            if (!latest.active || event.key !== "Escape" || event.defaultPrevented || isComposingKey(event)) {
              return;
            }
            const layer = nestedLayerOf(event.target, editor);
            if (layer === "native") event.stopPropagation();
            if (layer !== undefined) return;
            event.preventDefault();
            event.stopPropagation();
            Queue.offerUnsafe(queue, undefined);
          };
          editor.addEventListener("keydown", onKeyDown, { signal: listening.signal });
          return listening;
        }),
        (listening) => Effect.sync(() => listening.abort())
      )
    );
    const follow = Stream.drain(
      Stream.tap(changes, (next) =>
        Effect.sync(() => {
          latest = next;
        })
      )
    );
    return Stream.merge(escapes, follow);
  }
);

/**
 * How a layer an editor holds closes on Escape: `"kit"` through the kit's own Escape on the
 * document, `"native"` through the browser's close request.
 */
type NestedLayer = "kit" | "native";

/** The elements that open a layer over an editor. */
const LAYER = '[role="listbox"], [role="dialog"], [role="alertdialog"], [popover], dialog';

/**
 * The layer a key's target sits in: an open listbox anywhere, or the innermost dialog or popover
 * inside `editor`, `undefined` for none. The add menu's own popup around the editor does not count.
 * A `<dialog>` and an auto or hint popover count as native, since the browser closes a modal dialog
 * and those popovers on Escape. Any other dialog or popover counts as the kit's: Fuse's overlays
 * draw their dialog role in a manual popover in the top layer, or in place.
 */
const nestedLayerOf = (target: EventTarget | null, editor: HTMLElement): NestedLayer | undefined => {
  if (!isElement(target)) return undefined;
  const layer = target.closest(LAYER);
  if (layer === null) return undefined;
  if (layer.matches('[role="listbox"]')) return "kit";
  if (!editor.contains(layer)) return undefined;
  const native =
    isHTMLElementNamed(layer, "dialog") ||
    (isHTMLElement(layer) && (layer.popover === "auto" || layer.popover === "hint"));
  return native ? "native" : "kit";
};

/** What a text input reports to its typing pause: typed text, or an input method's composition. */
type PauseSignal = "typed" | "composing";

/**
 * The text editor's pause: 300ms after the last input, outside an input method's composition, which
 * waits for the composition to end and starts over from there. One wait runs at a time, in the
 * mount's scope: new input, a composition's start and the input leaving the page each interrupt
 * it.
 */
const TextPause = Mount.makeStream(
  "Fuse.DataTableFilter.TextPause",
  {},
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a builder's mount has no node type, so the mount narrows the host node itself
  (node: unknown) =>
    isHTMLElement(node)
      ? Stream.mergeAll(
          [
            Stream.fromEventListener<Event>(node, "input").pipe(
              Stream.map((event): PauseSignal => (isComposing(event) ? "composing" : "typed"))
            ),
            Stream.fromEventListener(node, "compositionstart").pipe(Stream.as<PauseSignal>("composing")),
            Stream.fromEventListener(node, "compositionend").pipe(Stream.as<PauseSignal>("typed")),
          ],
          { concurrency: "unbounded" }
        ).pipe(
          Stream.switchMap((signal) =>
            signal === "composing"
              ? Stream.empty
              : Stream.fromEffect(Effect.sleep(TEXT_PAUSE_MS).pipe(Effect.as(true)))
          )
        )
      : Stream.empty
);

/** A filter an editor drew, from the JSON its mount carries, `null` for none. */
const drawnFilter = (json: string): FilterValue | null => {
  const parsed: unknown = JSON.parse(json);
  return isFilterValue(parsed) ? parsed : null;
};

/**
 * Reports each applied filter an editor draws, `filter` its JSON, so `update` keeps or drops the
 * draft against each filter a host restores, and ends the chip's ghost, however many replace it
 * before the next intent. The stream carries the filter each render drew, so a later render cannot
 * change what it reports.
 */
const FollowAppliedFilter = Mount.makeStream(
  "Fuse.DataTableFilter.FollowAppliedFilter",
  { args: { filter: Schema.String } },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a builder's mount has no node type, and this mount reads only its args
  (_node: unknown, args, changes) =>
    Stream.concat(Stream.make(args), changes).pipe(Stream.map(({ filter }) => drawnFilter(filter)))
);

/**
 * The mount that reports the applied filter an editor draws while its draft started from another,
 * or while its chip's ghost still keeps a place the filter has taken back.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @param ctx - The render's context.
 * @param session - The editor's session.
 * @returns The mount.
 */
const followAppliedFilter = <Row, Msg>(ctx: FilterContext<Row, Msg>, session: Session) => {
  const applied = findFilter(ctx.filters, session.fieldId);
  const seen = session.draft?.seen ?? undefined;
  const ghosted = session.kind === "chip" && session.ghost !== null;
  // A drawn filter other than the one the draft started from is reported, as the stream carries it.
  return FollowAppliedFilter({ filter: JSON.stringify(applied ?? null) }).pipe(
    Mount.map((drawn) =>
      (session.draft === null || filterValuesEqual(seen, drawn ?? undefined)) && !(ghosted && drawn !== null)
        ? Component.noop
        : ctx.toMsg(Intent.FilterShown({ fieldId: session.fieldId, value: drawn }))
    )
  );
};

/** Whether an input event belongs to an input method's composition. */
const isComposing = (event: Event): boolean => "isComposing" in event && event.isComposing === true;

/**
 * Draws a field's editor.
 *
 * @template Row - The table's row type.
 * @template Msg - The message the view sends.
 * @param ctx - The render's context.
 * @param options - Where it stands, its session and its field.
 * @returns The editor.
 */
export const drawEditor = <Row, Msg>(ctx: FilterContext<Row, Msg>, options: EditorOptions<Row>) => {
  const { h, toMsg } = ctx;
  const { session, field } = options;
  const fieldId = session.fieldId;
  const menu = options.place === "menu";
  const titleId = ctx.id(`editor-title-${fieldId}`);
  const title = [
    field.icon === undefined
      ? null
      : h.span.attr("aria-hidden", "true").class("contents").children(field.icon(h)),
    h.span.class(slots.titleText()).children(field.label),
  ];
  const back = () => toMsg(Intent.OpenChanged({ open: { kind: "add" } }));
  const headerTitle =
    options.place === "menu"
      ? [
          Button(h, {
            variant: "ghost",
            size: "icon-sm",
            onPress: back(),
            element: h.button.class(slots.back()),
          })
            .attrs({ "data-slot": "data-table-filter-back", "aria-label": ctx.format("back") })
            // Shift+Tab from Back, the editor's first control, closes the menu, as Shift+Tab from
            // the search does.
            .on(
              "keydown",
              ({ key, shift }) =>
                key === "Tab" && shift ? toMsg(Intent.OpenChanged({ open: null })) : undefined,
              { preventDefault: true }
            )
            .children(CaretLeft(h)),
          h.span.attr("id", titleId).class(slots.title()).children(title),
        ]
      : options.popover.title(h.h2.class(slots.title())).children(title);
  const headerElement = h.div
    .attr("data-slot", "data-table-filter-header")
    .class(slots.header())
    .onMount(followAppliedFilter(ctx, session));
  const header = isListField(field)
    ? headerElement.children(headerTitle)
    : drawEditorOperator(ctx, session, field, (operator) => headerElement.children(headerTitle, operator));
  return (
    h.div
      .key(`${session.kind}:${fieldId}`)
      .attrs({
        "data-slot": "data-table-filter-editor",
        "data-kind": field.kind,
        "data-place": options.place,
        // A group of the editor's controls. In the menu it is named by its title inside the "Add
        // filter" dialog. In the popover the dialog takes its name from the title.
        role: "group",
        "aria-labelledby": menu ? titleId : undefined,
      })
      .class(cn(slots.editor(), menu ? slots.menuEditor() : undefined))
      .onMount(EditorKeys({ active: menu && !session.operatorOpen }).pipe(Mount.map(back)))
      // The editor keeps every key from the menu's own handling. In the menu, `EditorKeys` takes an
      // Escape that no control inside handled.
      .on("keydown", () => undefined)
      .children(
        header,
        // The body scrolls under a still header when a tall editor, such as a calendar, meets the
        // popup's height cap.
        h.div
          .attr("data-slot", "data-table-filter-editor-body")
          .class(slots.editorBody())
          .onMount(FocusOnMount())
          .children(drawKindEditor(ctx, options))
      )
  );
};

/** The kind's body. */
const drawKindEditor = <Row, Msg>(ctx: FilterContext<Row, Msg>, options: EditorOptions<Row>) => {
  const { field, session } = options;
  switch (field.kind) {
    case "option":
    case "multiOption":
    case "boolean":
      return drawOptionEditor(ctx, session, field);
    case "text":
      return drawTextEditor(ctx, options.place, session, field);
    case "number":
      return drawNumberEditor(ctx, session, field);
    case "date":
      return drawDateEditor(ctx, session, field);
  }
};

/**
 * The header's operator for a text, number or date field. It lists the operators the field
 * allows, and the operator decides the editor's shape, one value or a range. A pick converts the
 * draft, typed text included, and applies the pair in one write.
 */
const drawEditorOperator = <Row, Msg>(
  ctx: FilterContext<Row, Msg>,
  session: Session,
  field: Field<Row>,
  around: (operator: View.Input<Msg, never>) => TagBuilder<Msg, never, "div">
) => {
  const { h, toMsg } = ctx;
  const filter = findFilter(ctx.filters, session.fieldId);
  const range = field.kind === "number" ? ctx.facets.range(session.fieldId) : undefined;
  const draft = shownDraft(field, session, ctx.filters, range);
  // The Select draws around the header.
  return drawOperatorSelect(ctx, {
    key: `editor-operator:${session.fieldId}`,
    field,
    fieldId: session.fieldId,
    filter,
    operator: draft.operator,
    open: session.operatorOpen,
    align: "end",
    disabled: false,
    openChanged: (operatorOpen) =>
      toMsg(Intent.OpenChanged({ open: { kind: session.kind, fieldId: session.fieldId, operatorOpen } })),
    picked: (operator) => toMsg(Intent.DraftOperatorChanged({ operator, range: rangeOf(range) })),
    view: (list, select) =>
      around([
        list,
        select
          .trigger(ghostTriggerButton(h, slots.headerOperator()))
          .attrs({
            ...GHOST_BUTTON_MARKS,
            "data-slot": "data-table-filter-editor-operator",
            "aria-label": ctx.format("operatorLabel", { field: field.label }),
          })
          .children(select.value(h.span), CaretDown(h, { element: h.svg.attr("data-icon", "inline-end") })),
      ]),
  });
};

/**
 * The editor for an option, multi-option or boolean field: an inline combobox whose list is
 * `aria-multiselectable`, each tick applying at once. Its order is fixed as it opens, so a tick
 * never moves a row. The values footer follows the list.
 */
const drawOptionEditor = <Row, Msg>(
  ctx: FilterContext<Row, Msg>,
  session: Session,
  field: ListField<FilterIcon> & Field<Row>
) => {
  const { h, toMsg } = ctx;
  const fieldId = session.fieldId;
  const list = valueListOf(ctx, fieldId, field, session);
  const { order, matches } = list;
  const taking = takeListOrder(ctx, fieldId, list);
  const counts = ctx.facets.counts(fieldId);
  const picked = pickedValues(field, findFilter(ctx.filters, fieldId));
  const searchLabel = ctx.format("searchValues", { field: field.label });
  const group = (pinned: boolean) => (pinned ? "pinned" : "rest");
  const all = [
    ...order.pinned.map((option) => ({ value: option.value, label: option.label, group: group(true) })),
    ...order.rest.map((option) => ({ value: option.value, label: option.label, group: group(false) })),
  ];
  const shown = [
    ...matches.pinned.map((option) => ({ ...option, pinned: true })),
    ...matches.rest.map((option) => ({ ...option, pinned: false })),
  ];
  const row = (combobox: ComboboxParts<Msg>, option: (typeof shown)[number]) => {
    const count = counts === undefined ? undefined : (counts.get(option.value) ?? 0);
    return combobox.itemRow(
      {
        element: h.div
          .key(option.value)
          .attrs({
            "data-value": option.value,
            "data-pinned": option.pinned ? "" : undefined,
            "data-zero": count === 0 ? "" : undefined,
          })
          .class(slots.editorOption()),
        value: option.value,
      },
      option.icon === undefined
        ? null
        : h.span.attr("aria-hidden", "true").class(slots.rowIcon()).children(option.icon(h)),
      h.span.class(slots.rowLabel()).children(option.label),
      count === undefined ? null : drawCount(ctx, count)
    );
  };
  const editor = h.div
    .attr("data-slot", "data-table-filter-option-editor")
    .class(slots.optionEditor())
    .onMount(HighlightFirstValue());
  return Combobox(h, {
    key: `options:${fieldId}`,
    props: {
      open: true,
      inline: true,
      multiple: true,
      autoHighlight: true,
      items: all,
      // The list draws these rows, never every option of a large field.
      filteredItems: shown.map((option) => ({
        value: option.value,
        label: option.label,
        group: group(option.pinned),
      })),
      value: [...picked],
      inputValue: session.valueQuery,
      locale: ctx.locale,
    },
    onEmit: {
      RequestedOpen: () => undefined,
      RequestedClose: () => undefined,
      Picked: ({ value }) => {
        const next = isList(value) ? value.filter(Predicate.isString) : value === null ? [] : [value];
        const after = new Set(next);
        const changed =
          next.find((item) => !picked.includes(item)) ?? picked.find((item) => !after.has(item));
        return changed === undefined ? undefined : toMsg(Intent.OptionToggled({ fieldId, value: changed }));
      },
      // Only the user's own edits, deletion included, change the query. The kit clears the text
      // after a pick, which React Fuse's list does not, so a pick keeps the search and Select all
      // keeps to its matches.
      RequestedInputValue: ({ inputValue, reason }) =>
        reason === "input-change" ? toMsg(Intent.ValueQueryChanged({ query: inputValue })) : undefined,
      Highlighted: () => undefined,
      Settled: () => undefined,
    },
    view: (combobox) =>
      editor.children(
        h.div.class(cn(slots.search(), slots.editorSearch())).children(
          combobox.inputGroup(h.div).children(
            InputGroup.Addon(h.div, { align: "inline-start" }).children(MagnifyingGlass(h)),
            combobox
              .input(h.input)
              .attrs({ "aria-label": searchLabel, placeholder: searchLabel, ...FIRST })
              // The inline list has no popup of its own to close, so Escape closes the popover.
              .on("keydown", ({ key, composing }) =>
                key === "Escape" && !composing ? toMsg(Intent.OpenChanged({ open: null })) : undefined
              )
          )
        ),
        combobox.emptyRow(h.div.class(slots.editorEmpty()), ctx.format("noValues")),
        combobox.list(taking === undefined ? h.div : h.div.onMount(taking)).children(
          matches.pinned.length === 0
            ? null
            : combobox.group({ element: h.div.attr("data-group", "pinned"), group: "pinned" }).children(
                shown.filter((option) => option.pinned).map((option) => row(combobox, option)),
                // Inside the pinned group, so it leaves with the group when a search empties it.
                matches.rest.length === 0 ? null : combobox.separator(h.div)
              ),
          matches.rest.length === 0
            ? null
            : combobox
                .group({ element: h.div.attr("data-group", "rest"), group: "rest" })
                .children(shown.filter((option) => !option.pinned).map((option) => row(combobox, option)))
        ),
        h.p
          .attrs({ role: "status", "data-slot": "data-table-filter-narrow" })
          .class(slots.editorNarrowHint())
          .children(matches.more ? ctx.format("narrowHint") : null),
        drawValuesFooter(ctx, { fieldId, field, order, session })
      ),
  });
};

/**
 * The editor for a text filter. It applies after a typing pause, on Enter, which also closes, and
 * on every other exit. An emptied draft removes the filter.
 */
const drawTextEditor = <Row, Msg>(
  ctx: FilterContext<Row, Msg>,
  place: EditorPlace["place"],
  session: Session,
  field: TextField<Row>
) => {
  const { h, toMsg } = ctx;
  const filter = findFilter(ctx.filters, session.fieldId);
  const applied = filter?.kind === "text" ? filter.values[0] : "";
  const draft = shownDraft(field, session, ctx.filters, undefined);
  const text = String(draft.values[0] ?? "");
  const hintId = ctx.id(`text-hint-${session.fieldId}`);
  return h.div
    .attrs({ "data-slot": "data-table-filter-text", "data-dirty": text.trim() !== applied ? "" : undefined })
    .class(slots.body())
    .children(
      drawInputGroupRoot(h.div).children(
        InputGroup.Input(h, {
          element: h.input
            .attrs({
              "aria-label": field.label,
              "aria-describedby": hintId,
              placeholder: field.placeholder ?? ctx.format("textPlaceholder"),
              ...FIRST,
            })
            .onMount(TextPause().pipe(Mount.map(() => toMsg(Intent.DraftSettled({ close: false })))))
            .on(
              "keydown",
              ({ key, composing, repeat, selectionStart, selectionEnd }) => {
                if (composing) return undefined;
                if (key === "Enter") return toMsg(Intent.DraftSettled({ close: true }));
                if (place !== "menu") return undefined;
                // In the add menu a fresh Backspace in an empty input goes back a step, as Command's
                // search does. A held Backspace that has just emptied the input is still deleting.
                const empty = text === "" && selectionStart === 0 && selectionEnd === 0;
                return key === "Backspace" && !repeat && empty
                  ? toMsg(Intent.OpenChanged({ open: { kind: "add" } }))
                  : undefined;
              },
              { preventDefault: true }
            ),
          props: { value: text },
          onUpdate: ({ value }) => toMsg(Intent.DraftChanged({ operator: draft.operator, values: [value] })),
        })
      ),
      // The text applies as the user types, and Enter applies at once and closes.
      h.p.attr("id", hintId).class(slots.hint()).children(Kbd(h).children("↵"), ctx.format("closeHint"))
    );
};

/** One number per position the operator takes, with `""` for a position not yet set. */
const numberPositions = (values: ReadonlyArray<string | number>, count: number): Array<number | ""> =>
  Array.from({ length: count }, (_, index) => {
    const value = values[index];
    return isFiniteNumber(value) ? value : "";
  });

/**
 * The editor for a number filter. The operator decides its shape, one field or a range. A new
 * range opens with the facet range as its draft and applies only once a value changes. Values
 * settle when the user finishes, and Enter in a field also closes.
 */
const drawNumberEditor = <Row, Msg>(
  ctx: FilterContext<Row, Msg>,
  session: Session,
  field: NumberFieldConfig<Row>
) => {
  const { h, toMsg } = ctx;
  const step = field.step ?? 1;
  const range = ctx.facets.range(session.fieldId);
  const bounds = range === undefined ? undefined : stepBounds(range, step);
  const draft = shownDraft(field, session, ctx.filters, range);
  const target = targetOf("number", draft.operator);
  const count = target === "range" ? 2 : 1;
  const [low = "", high = ""] = numberPositions(draft.values, count);
  const invalid = target === "range" && low !== "" && high !== "" && low > high;
  const lastEdited = session.draft?.lastEdited ?? 1;
  const change = (values: DraftValues["values"], position: number, commit: "none" | "settle") =>
    toMsg(
      Intent.DraftChanged({
        operator: draft.operator,
        values: [...values],
        range: rangeOf(range),
        position,
        commit,
      })
    );
  const at = (index: number, value: number | null) => {
    const next = numberPositions(draft.values, count);
    next[index] = value ?? "";
    return next;
  };
  const names = target === "range" ? [ctx.format("minimum"), ctx.format("maximum")] : [field.label];
  const slider =
    bounds === undefined
      ? null
      : FuseField(h, {
          key: `number-slider:${session.fieldId}`,
          props: {},
          view: (frame) =>
            frame.root(h.div).children(
              Slider(h, {
                key: `slider:${session.fieldId}`,
                props: {
                  value:
                    target === "range"
                      ? [low === "" ? bounds[0] : low, high === "" ? bounds[1] : high]
                      : low === ""
                        ? bounds[0]
                        : low,
                  min: bounds[0],
                  max: bounds[1],
                  step,
                  largeStep: step * 10,
                },
                thumbLabels: target === "range" ? names : undefined,
                formatOptions: field.format,
                locale: ctx.locale,
                onEmit: {
                  Moved: ({ value }) => change(Array.isArray(value) ? value : [value], 0, "none"),
                  Committed: ({ value }) => change(Array.isArray(value) ? value : [value], 0, "settle"),
                },
                view: (parts) =>
                  parts.root(h.div.attr("aria-label", field.label)).children(
                    parts.control(h.div).children(
                      parts.track(h.div).children(parts.indicator(h.div)),
                      ...parts.values.map((_, index) =>
                        parts.thumb({
                          element: h.div,
                          input:
                            count === 1 ? frame.control(h.input).attr("aria-label", field.label) : h.input,
                          index,
                        })
                      )
                    )
                  ),
              })
            ),
        });
  return h.div
    .attrs({ "data-slot": "data-table-filter-number", "data-invalid": invalid ? "" : undefined })
    .class(slots.body())
    .children(
      slider,
      h.div
        .attrs({ role: "group", "aria-label": field.label })
        .class(slots.numberStack())
        // NumberField commits on blur, not on Enter. Enter settles what the fields show and closes,
        // as it does in the text editor.
        .on(
          "keydown",
          ({ key, composing }) =>
            key === "Enter" && !composing ? toMsg(Intent.DraftSettled({ close: true })) : undefined,
          { preventDefault: true }
        )
        .children(
          names.map((name, index) => {
            const value = [low, high][index] ?? "";
            const marked = invalid && index === lastEdited;
            const edited = session.draft?.edited === true && index === lastEdited;
            const input = (index === 0 ? h.input.attrs(FIRST) : h.input).attr(
              "data-last-edited",
              edited ? "" : undefined
            );
            return NumberField(h, {
              // By place, not by the localized label, so a locale change keeps the focused input.
              key: `number:${session.fieldId}:${target}:${String(index)}`,
              props: {
                value: value === "" ? null : value,
                step,
                format: field.format,
                locale: ctx.locale,
              },
              label: name,
              invalid: marked,
              errorMessage: marked ? ctx.format("invalidRange") : undefined,
              onEmit: {
                Updated: ({ value: next }) => change(at(index, next), index, "none"),
                Committed: ({ value: next }) => change(at(index, next), index, "settle"),
              },
              view: (parts) =>
                parts
                  .root(h.div)
                  .children(
                    parts
                      .group(h.div)
                      .children(
                        parts.input(
                          input.on(
                            "keydown",
                            ({ key, composing }) =>
                              key === "Enter" && !composing
                                ? toMsg(Intent.DraftSettled({ close: true }))
                                : undefined,
                            { preventDefault: true }
                          )
                        ),
                        parts.steppers(h.div)
                      )
                  ),
            });
          })
        )
    );
};
