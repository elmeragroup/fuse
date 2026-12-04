// The phone editor of fuse-core inside a headless component in the kit's style. The consumer's
// model holds the number, the country when it is controlled, and whether the country popup is
// open; the editor's own record, the caret it puts back and the notices it has sent stay in this
// component's model, as the kit's NumberField keeps the text being typed. The editor's record and
// the last steered notice are opaque objects with no JSON form. The server never advances them, so
// the server's model carries `null` for both, and the client derives the record from its props
// again, as `init` did on the server. A user's edit, paste or
// pick is a message, which the editor turns into a proposal the component emits. A new prop reaches
// the editor through the `Observe` mount, which sends `Committed` after each render that shows
// another editor state, as React Fuse's hook folds props in during render and sends its notices
// from the commit. The country picker is the kit's `Combobox` with its input in the popup, a child
// whose events map to this component's messages, as the kit's DatePicker embeds its Calendar.
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as SchemaGetter from "effect/SchemaGetter";
import * as Stream from "effect/Stream";
import type * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import { Combobox, ComboboxChangeReason } from "effect/ui/kit";
import type { ComboboxValue } from "effect/ui/kit";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";
import type { MetadataJson } from "libphonenumber-js/core";

import {
  countryNameResolver,
  sortByCountryName,
} from "@elmeragroup/fuse-core/components/phone-number-field/country-names";
import type { PhoneSelection } from "@elmeragroup/fuse-core/components/phone-number-field/phone-caret";
import {
  commitCountry,
  publishCountry,
  startCountryNotices,
} from "@elmeragroup/fuse-core/components/phone-number-field/phone-country-notices";
import type { CountryNotices } from "@elmeragroup/fuse-core/components/phone-number-field/phone-country-notices";
import * as PhoneEditor from "@elmeragroup/fuse-core/components/phone-number-field/phone-editor";
import type {
  PhoneEditorProps,
  PhoneEditorState,
} from "@elmeragroup/fuse-core/components/phone-number-field/phone-editor";
import type {
  PhoneCountryCode,
  PhoneNumberCountry,
} from "@elmeragroup/fuse-core/components/phone-number-field/phone-engine";
import { hasFocus } from "@elmeragroup/fuse-core/dom/active-element";
import { isHTMLElementNamed } from "@elmeragroup/fuse-core/dom/dom-node";
import { flagAssets } from "@elmeragroup/fuse-core/flags/manifest";

/** The URL of each packaged flag, by country code. */
const flagUrls: ReadonlyMap<string, string> = new Map(Object.entries(flagAssets));

/**
 * Whether a code is a country the field can show: a libphonenumber country with a packaged flag.
 *
 * @param code - The code.
 * @returns Whether it is such a code.
 */
const isPhoneCountryCode = (code: string): code is PhoneCountryCode => flagUrls.has(code);

/** A country code the field can show. It compares and encodes as a string. */
export const PhoneCountryCodeSchema = Schema.String.pipe(
  Schema.refine(isPhoneCountryCode, { expected: "PhoneCountryCode" })
);

/** Custom or trimmed libphonenumber metadata, compared by identity, as React Fuse compares it. */
const MetadataSchema = Schema.declare(
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- `Schema.declare` hands its guard any value, which the guard parses
  (u): u is MetadataJson => typeof u === "object" && u !== null && "countries" in u,
  { expected: "MetadataJson" }
);

/** The format `Updated` reports and the hidden input submits. */
export const PhoneNumberFormatSchema = Schema.Literals(["e164", "international", "national", "raw"]);

/** The props the component reads. The wrapper resolves the locale and the defaults it documents. */
export const PhoneNumberFieldCoreProps = Schema.Struct({
  value: Schema.String,
  countryCode: Schema.optional(PhoneCountryCodeSchema),
  defaultCountryCode: Schema.optional(PhoneCountryCodeSchema),
  metadata: Schema.optional(MetadataSchema),
  countries: Schema.optional(Schema.Array(PhoneCountryCodeSchema)),
  autoDetectCountry: Schema.optional(Schema.Boolean),
  international: Schema.optional(Schema.Boolean),
  preserveOnCountryChange: Schema.optional(Schema.Boolean),
  outputFormat: Schema.optional(PhoneNumberFormatSchema),
  formatOnType: Schema.optional(Schema.Boolean),
  open: Schema.Boolean,
  disabled: Schema.optional(Schema.Boolean),
  readOnly: Schema.optional(Schema.Boolean),
  required: Schema.optional(Schema.Boolean),
  name: Schema.optional(Schema.String),
  locale: Schema.String,
});

/** The props the component reads. */
export type PhoneNumberFieldCoreProps = typeof PhoneNumberFieldCoreProps.Type;

/**
 * What the field emits: `Updated` with a proposed number, `UpdatedCountry` with a country the
 * notice contract announces, and the picker's `RequestedOpen` and `RequestedClose`.
 */
export const PhoneNumberFieldEvents = UiSchema.TaggedEnum({
  Updated: { value: Schema.String },
  UpdatedCountry: { code: PhoneCountryCodeSchema, dialCode: Schema.String },
  RequestedOpen: { reason: ComboboxChangeReason },
  RequestedClose: { reason: ComboboxChangeReason },
});

/** What the field emits. */
export type PhoneNumberFieldEvents = typeof PhoneNumberFieldEvents.Type;

/**
 * Whether a value is one of the editor's opaque objects. `Schema.declare` hands its guard any value.
 *
 * @param u - The value.
 * @returns Whether it is an object.
 */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- `Schema.declare` hands its guard any value, which the guard parses
const isOpaque = <T extends object>(u: unknown): u is T =>
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- the editor's objects are opaque, so the guard can only tell an object
  typeof u === "object" && u !== null;

/**
 * One of the editor's opaque objects, compared by identity: a new object is a new state.
 *
 * @param expected - The object's name, for a failed parse.
 * @returns The schema.
 */
const opaque = <T extends object>(expected: string) =>
  Schema.declare(isOpaque<T>, { expected }).pipe(
    Schema.overrideToEquivalence(() => (left, right) => left === right)
  );

/**
 * One of the editor's opaque objects in the model, or `null` before the field derives it. Its JSON
 * form is `null`, so the server's model encodes, and the client derives the object again.
 *
 * @param expected - The object's name, for a failed parse.
 * @returns The schema.
 */
const stored = <T extends object>(expected: string) =>
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- `Schema.declare` hands its guard any value, which the guard parses
  Schema.declare((u: unknown): u is T | null => u === null || isOpaque<T>(u), {
    expected,
    toCodecJson: () =>
      Schema.link<T | null>()(Schema.Null, {
        decode: SchemaGetter.transform(() => null),
        encode: SchemaGetter.transform(() => null),
      }),
  }).pipe(Schema.overrideToEquivalence(() => (left, right) => left === right));

/** The editor state a render shows, as a mount's arg. */
const EditorState = opaque<PhoneEditorState>("PhoneEditorState");

/** What `UpdatedCountry` has told the parent, as core's notices record it. */
const CountryNoticesSchema = Schema.Struct({
  shown: PhoneCountryCodeSchema,
  disagreement: Schema.NullOr(Schema.String),
  version: Schema.Finite,
});

const sameNotices = (left: CountryNotices, right: CountryNotices): boolean =>
  left.shown === right.shown && left.disagreement === right.disagreement && left.version === right.version;

const Model = Schema.Struct({
  /** The editor's record, or `null` until the field derives it from its props, as after hydration. */
  editor: stored<PhoneEditorState>("PhoneEditorState"),
  /** What `UpdatedCountry` has told the parent. */
  countryNotices: CountryNoticesSchema,
  /**
   * The steered notice the field last delivered, or `null`. A steered notice stays on the states
   * after it until a newer one replaces it, so the last one delivered is the only one a later
   * state can carry again.
   */
  handledNotice: stored<PhoneEditor.ValueNotice>("PhoneEditorValueNotice"),
  /** The picker's search text. */
  search: Schema.String,
  /** The locale the rows were sorted in as the picker last opened, or `null` before the first open. */
  rowLocale: Schema.NullOr(Schema.String),
  /** Counts the picks, so the number input takes focus after each one. */
  picks: Schema.Finite,
  /**
   * The number a proposal that moved the country made, held until the render after the parent
   * answered `UpdatedCountry`, or `null`.
   */
  held: Schema.NullOr(Schema.String),
});

type Model = typeof Model.Type;

const Message = UiSchema.TaggedEnum({
  Edited: {
    value: Schema.String,
    selectionStart: Schema.NullOr(Schema.Finite),
    selectionEnd: Schema.NullOr(Schema.Finite),
    inputType: Schema.String,
  },
  Pasted: { text: Schema.String },
  Committed: {},
  PickedCountry: { code: Schema.NullOr(Schema.String) },
  RequestedOpenPicker: { reason: ComboboxChangeReason },
  RequestedClosePicker: { reason: ComboboxChangeReason },
  RequestedSearch: { text: Schema.String },
});

/** The editor's props, with React Fuse's defaults. */
const editorProps = (props: PhoneNumberFieldCoreProps): PhoneEditorProps => ({
  value: props.value,
  defaultCountryCode: props.defaultCountryCode ?? "NO",
  countryCode: props.countryCode,
  metadata: props.metadata,
  countries: props.countries,
  autoDetectCountry: props.autoDetectCountry ?? true,
  international: props.international ?? false,
  outputFormat: props.outputFormat ?? "e164",
  formatOnType: props.formatOnType ?? false,
  preserveOnCountryChange: props.preserveOnCountryChange ?? false,
});

/**
 * The editor state the props show, folded in as React Fuse folds them in during render. Before the
 * model holds a record, as after hydration, the record is the one `init` derives from the props.
 */
const shownState = (model: Model, props: PhoneNumberFieldCoreProps): PhoneEditorState => {
  const editor = editorProps(props);
  return PhoneEditor.reconcile(model.editor ?? PhoneEditor.create(editor), editor);
};

const countryEvent = (country: Readonly<PhoneNumberCountry>): PhoneNumberFieldEvents =>
  PhoneNumberFieldEvents.UpdatedCountry({ code: country.code, dialCode: country.dialCode });

/** Whether the field takes edits: neither disabled nor read-only. */
const editable = (props: PhoneNumberFieldCoreProps): boolean =>
  props.disabled !== true && props.readOnly !== true;

/**
 * The single selected value a combobox pick carries.
 *
 * @param value - The pick's whole selection.
 * @returns The picked value, or `null` for none.
 */
const pickedValue = (value: ComboboxValue): string | null =>
  (value === null ? [] : [value].flat())[0] ?? null;

/**
 * The kit combobox's parts the country picker draws. A named type, so the declarations name the
 * kit's public `Combobox` rather than the private modules its parts' types come from.
 */
export type PhoneCountryPickerParts = Pick<
  Component.Headless.Parts<typeof Combobox>,
  | "trigger"
  | "positioner"
  | "popup"
  | "input"
  | "list"
  | "item"
  | "itemIndicator"
  | "empty"
  | "items"
  | "mounted"
>;

/**
 * Narrows the combobox's parts to the picker's.
 *
 * @param combobox - The kit combobox's parts.
 * @returns The parts the picker draws.
 */
const pickerParts = (combobox: PhoneCountryPickerParts): PhoneCountryPickerParts => combobox;

/** Flag attributes as the kit writes them: an empty value while on, absent while off. */
const flag = (on: boolean): string | undefined => (on ? "" : undefined);

// A part's decoration builder has no element type, so each mount takes any node and acts only on
// the element it expects, which the field's own parts always are in a browser host.

/**
 * The number input's work after each render, in one mount, since an element takes one:
 *
 * - It sends `Committed` once the field mounts and after each render that shows another editor
 *   state, so new props and the parent's answers reach the editor's notices, as React Fuse's
 *   effects run after each commit.
 * - It puts back the caret an edit's proposal carries, once per edit, while the input shows the
 *   display it proposed and has focus, as React Fuse's hook does from its layout effect.
 * - It focuses the input after a pick, in the frame after the popup closes, as React Fuse does from
 *   `requestAnimationFrame`, so the focus the picker returns to its trigger moves on.
 */
const TrackNumberInput = Mount.makeStream(
  "Fuse.PhoneNumberField.TrackNumberInput",
  // `EditorState` compares by identity, so each render that shows another state changes the args.
  { args: { state: EditorState, picks: Schema.Finite } },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type
  (input: unknown, args, changes) => {
    if (!isHTMLElementNamed(input, "input")) return Stream.empty;
    let handled: PhoneSelection | null = null;
    let picks = args.picks;
    const placeCaret = (state: PhoneEditorState) => {
      const { selection, displayValue } = PhoneEditor.view(state);
      if (selection === null || selection === handled) return;
      handled = selection;
      if (input.value !== displayValue || !hasFocus(input)) return;
      input.setSelectionRange(selection.start, selection.end, selection.direction ?? undefined);
    };
    const view = input.ownerDocument.defaultView ?? window;
    const first = Stream.fromEffect(
      Effect.sync(() => {
        placeCaret(args.state);
        return Message.Committed();
      })
    );
    const next = Stream.mapEffect(changes, (change) =>
      Effect.sync(() => {
        placeCaret(change.state);
        if (change.picks !== picks) {
          picks = change.picks;
          view.requestAnimationFrame(() => input.focus());
        }
        return Message.Committed();
      })
    );
    return Stream.concat(first, next);
  }
);

/** The editor state a transition leaves, what the field tells its parent of it, and what it holds. */
type Published = {
  readonly editor: PhoneEditorState;
  readonly countryNotices: CountryNotices;
  readonly events: ReadonlyArray<PhoneNumberFieldEvents>;
  readonly held: string | null;
};

/**
 * The field's state after a user's transition, and what it tells the parent: the country the
 * notices announce as the proposal is made, then the proposed number, unless the parent already
 * holds it. React Fuse calls `onCountryChange` before `onChange` in the same order, and reads the
 * parent's committed value between the two, so a parent that set the number while it took the
 * country hears no `onChange`. An update cannot read the parent's model, so a number proposed with
 * a country is held, and `Committed`, which follows the render that shows the parent's answer,
 * sends it unless the parent then holds it.
 */
const publish = (
  $: { readonly model: Model; readonly props: PhoneNumberFieldCoreProps },
  current: PhoneEditorState,
  next: PhoneEditorState
): Published => {
  if (next === current)
    return { editor: current, countryNotices: $.model.countryNotices, events: [], held: $.model.held };
  const { notices: countryNotices, country } = publishCountry(
    $.model.countryNotices,
    PhoneEditor.observeCountry(next)
  );
  const proposed = PhoneEditor.proposedValue(next);
  if (country !== null)
    return { editor: next, countryNotices, events: [countryEvent(country)], held: proposed };
  const events =
    proposed !== null && proposed !== $.props.value
      ? [PhoneNumberFieldEvents.Updated({ value: proposed })]
      : [];
  return { editor: next, countryNotices, events, held: null };
};

/**
 * The phone field's engine and picker as a headless component. Its parts are the kit combobox's,
 * for the picker, beside the number `input`, the hidden `submitted` input, and the `group` that
 * anchors the popup, with the state they show.
 */
export const PhoneNumberFieldCore = Html.component({
  name: "FusePhoneNumberField",
  props: PhoneNumberFieldCoreProps,
  model: Model,
  message: Message,
  events: PhoneNumberFieldEvents,
  restore: false,
}).make({
  init: ({ props }) => {
    const editor = PhoneEditor.create(editorProps(props));
    return {
      editor,
      countryNotices: startCountryNotices(PhoneEditor.observeCountry(editor)),
      handledNotice: null,
      search: "",
      rowLocale: null,
      picks: 0,
      held: null,
    };
  },
  update: {
    Edited: ($, { value, selectionStart, selectionEnd, inputType }) => {
      if (!editable($.props)) return $.model;
      const current = shownState($.model, $.props);
      const { editor, countryNotices, events, held } = publish(
        $,
        current,
        PhoneEditor.edit(current, {
          value,
          selectionStart,
          selectionEnd,
          selectionDirection: null,
          inputType: inputType === "" ? null : inputType,
        })
      );
      return $.evolve({ editor, countryNotices, held }).emit(...events);
    },
    Pasted: ($, { text }) => {
      if (!editable($.props)) return $.model;
      const current = shownState($.model, $.props);
      const { editor, countryNotices, events, held } = publish($, current, PhoneEditor.paste(current, text));
      return $.evolve({ editor, countryNotices, held }).emit(...events);
    },
    PickedCountry: ($, { code }) => {
      if (!editable($.props)) return $.model;
      const current = shownState($.model, $.props);
      const picked = code !== null && isPhoneCountryCode(code) ? code : undefined;
      const { editor, countryNotices, events, held } = publish(
        $,
        current,
        PhoneEditor.selectCountry(current, picked)
      );
      return $.evolve({ editor, countryNotices, held, picks: (picks) => picks + 1 }).emit(...events);
    },
    Committed: ($) => {
      const current = shownState($.model, $.props);
      const events: Array<PhoneNumberFieldEvents> = [];
      // The parent has answered the country, so the held number goes out unless it already holds it.
      const held = $.model.held;
      if (held !== null && held !== $.props.value)
        events.push(PhoneNumberFieldEvents.Updated({ value: held }));
      const { notices, country } = commitCountry($.model.countryNotices, PhoneEditor.observeCountry(current));
      if (country !== null) events.push(countryEvent(country));
      const countryNotices = sameNotices(notices, $.model.countryNotices) ? $.model.countryNotices : notices;
      // A notice is delivered once, in the first commit that reads it, even when its output is `null`.
      const steered = PhoneEditor.steeredNotice(current);
      const delivers = steered !== null && steered.notice !== $.model.handledNotice;
      if (delivers && steered.output !== null && steered.output !== $.props.value) {
        events.push(PhoneNumberFieldEvents.Updated({ value: steered.output }));
      }
      const handledNotice = delivers ? steered.notice : $.model.handledNotice;
      const unchanged =
        current === $.model.editor &&
        held === null &&
        countryNotices === $.model.countryNotices &&
        handledNotice === $.model.handledNotice;
      const next = unchanged
        ? $.model
        : { ...$.model, editor: current, held: null, countryNotices, handledNotice };
      return $.set(next).emit(...events);
    },
    RequestedOpenPicker: ($, { reason }) =>
      $.evolve({ rowLocale: $.props.locale }).emit(PhoneNumberFieldEvents.RequestedOpen({ reason })),
    RequestedClosePicker: ($, { reason }) => $.emit(PhoneNumberFieldEvents.RequestedClose({ reason })),
    RequestedSearch: ($, { text }) => $.evolve({ search: text }),
  },
  parts: (p, model) => {
    const props = p.props;
    const state = shownState(model, props);
    const shown = PhoneEditor.view(state);
    const disabled = props.disabled === true;
    const readOnly = props.readOnly === true;
    const name = props.name;
    const groupId = p.id("group");
    const countryName = countryNameResolver(props.locale);
    // Rows keep catalog order until the first open, then sort by name in the locale the picker last
    // opened in, as React Fuse's do.
    const rows =
      model.rowLocale === null ? shown.countries : sortByCountryName(shown.countries, model.rowLocale);
    const items = rows.map((country) => ({ value: country.code, label: countryName(country.code) }));
    const dialCodes = new Map<string, string>(
      shown.countries.map((country) => [country.code, country.dialCode])
    );

    const numberInput = p.part("input", (b) =>
      b
        .attrs({
          name: name === undefined ? undefined : `${name}-display-value`,
          required: flag(props.required === true),
          readonly: flag(readOnly),
          value: shown.displayValue,
        })
        .value(shown.displayValue)
        .disabled(disabled)
        .on("input", ({ value, selectionStart, selectionEnd, inputType }) =>
          Message.Edited({ value, selectionStart, selectionEnd, inputType })
        )
        .on("paste", ({ text }) => (editable(props) ? Message.Pasted({ text }) : undefined), {
          preventDefault: true,
        })
        .onMount(TrackNumberInput({ state, picks: model.picks }))
    );

    const submitted = p.part("input", (b) =>
      b.attrs({ type: "hidden", name, value: shown.outputValue }).value(shown.outputValue).disabled(disabled)
    );

    const fieldGroup = p.part("div", (b) => b.attr("id", groupId));

    return p.child(Combobox, {
      props: {
        open: props.open,
        inputValue: model.search,
        items,
        value: shown.country.code,
        inputInPopup: true,
        locale: props.locale,
        disabled: props.disabled,
        readOnly: props.readOnly,
        anchor: groupId,
        side: "bottom",
        align: "start",
        sideOffset: 6,
      },
      onEmit: {
        RequestedOpen: ({ reason }) => Message.RequestedOpenPicker({ reason }),
        RequestedClose: ({ reason }) => Message.RequestedClosePicker({ reason }),
        Picked: ({ value }) => Message.PickedCountry({ code: pickedValue(value) }),
        RequestedInputValue: ({ inputValue }) => Message.RequestedSearch({ text: inputValue }),
        Highlighted: () => undefined,
        Settled: () => undefined,
      },
      parts: (combobox) => ({
        picker: pickerParts(combobox),
        /** The country the field shows. */
        country: shown.country,
        /** The countries the picker offers, in catalog order. */
        countries: shown.countries,
        /** The text the number input shows. */
        displayValue: shown.displayValue,
        /** The number the field submits and reports. */
        outputValue: shown.outputValue,
        /** The localized name of a country. */
        countryName,
        /** The URL of a country's packaged flag. */
        flagUrl: (code: string) => flagUrls.get(code),
        /** The dial code of an offered country. */
        dialCode: (code: string) => dialCodes.get(code) ?? "",
        disabled,
        readOnly,
        /** Whether the field takes edits and picks. */
        editable: !disabled && !readOnly,
        /** The number input. */
        numberInput,
        /** The hidden input that submits `outputValue` under `name`. */
        submitted,
        /** The field box, which anchors the popup. */
        fieldGroup,
        /** The id of the trigger's name, its dial code and country. */
        nameId: p.id("country-name"),
        /** The id of the trigger's description, the select-country action. */
        descriptionId: p.id("country-description"),
      }),
    });
  },
});
