// A frozen copy of the phone editor and engine as #586, the "skip onChange when the output didn't
// change" layer, left them, before controlled country. It is the differential
// oracle for a field without `countryCode`, which must behave exactly as this base does. Do not
// edit it to follow the live editor: copy it again only to move the oracle to a newer base.
import type { CountryCode, MetadataJson } from "libphonenumber-js/core";

import {
  cleanPhoneInput,
  defaultMetadata,
  getCountries,
  processInputWithDetection,
  requirePickerCountries,
  resolvePhoneFieldValues,
  resolveSelectedCountry,
  toInternationalInput,
} from "./phone-engine";
import type {
  PhoneCountryCode,
  PhoneFieldValues,
  PhoneNumberCountry,
  PhoneNumberFormat,
  ProcessedPhoneInput,
} from "./phone-engine";

/**
 * The phone editor: every change to the typed number, its country and the caret, as pure
 * transitions over an opaque {@link PhoneEditorState}. An edit, paste or country pick becomes a
 * proposal, which shows while the parent leaves `value` undefined or echoes the proposal's
 * output. `reconcile` folds new props in; `view` reads what the field shows, and
 * `proposedValue` the output a transition just proposed.
 */

/** The props the editor reads, as `PhoneNumberField` takes them. */
export type PhoneEditorProps = {
  /** Authoritative controlled value; URI-decoded when received. */
  readonly value?: string | undefined;
  /** Initial number of an uncontrolled field, and the target of its form reset. */
  readonly defaultValue?: string | undefined;
  /** Initial country, and the country a reset reads its default in. */
  readonly defaultCountryCode?: PhoneCountryCode | undefined;
  /** The catalog numbers parse with. */
  readonly metadata?: MetadataJson | undefined;
  /** The codes the picker offers, compared by value. */
  readonly countries?: readonly PhoneCountryCode[] | undefined;
  /** Detect the country from a `+` or `00` prefix. */
  readonly autoDetectCountry?: boolean | undefined;
  /** Keep entered digits and international prefixes in the display. */
  readonly international?: boolean | undefined;
  /** The format of the output value. */
  readonly outputFormat?: PhoneNumberFormat | undefined;
  /** Format the display as the user types. */
  readonly formatOnType?: boolean | undefined;
  /** Keep the digits when the country changes. */
  readonly preserveOnCountryChange?: boolean | undefined;
};

/** A selection direction, as `HTMLInputElement.selectionDirection` reports it. */
export type PhoneSelectionDirection = "forward" | "backward" | "none";

/** One change to the input's text, read from the input after the browser applied it. */
export type PhoneEdit = {
  /** The input's value after the change. */
  readonly value: string;
  /** The input's `selectionStart` after the change. */
  readonly selectionStart: number | null;
  /** The input's `selectionEnd` after the change. */
  readonly selectionEnd: number | null;
  /** The input's `selectionDirection` after the change. */
  readonly selectionDirection: PhoneSelectionDirection | null;
  /** The `inputType` of the change's `InputEvent`, or null for any other event. */
  readonly inputType: string | null;
};

/** A selection as UTF-16 offsets into the display, as `setSelectionRange` takes them. */
export type PhoneSelection = {
  /** The offset of the selection's start. */
  readonly start: number;
  /** The offset of the selection's end. */
  readonly end: number;
  /** The selection's direction, when the edit reported one. */
  readonly direction: PhoneSelectionDirection | null;
};

/** What the field shows for a state. */
export type PhoneEditorView = {
  /** The text the number input shows. */
  readonly displayValue: string;
  /** The value the field emits and submits. */
  readonly outputValue: string;
  /** The country the picker shows. */
  readonly country: Readonly<PhoneNumberCountry>;
  /**
   * The picker countries, in catalog order. The same array until the catalog changes. Read-only,
   * since the editor keeps reading the configuration through it.
   */
  readonly countries: ReadonlyArray<Readonly<PhoneNumberCountry>>;
  /**
   * Where the latest edit left the caret, while the field shows the display it proposed, or
   * null to leave the caret alone. The same object for as long as that edit's caret lasts,
   * and a new one for each edit, even one that proposes the display already shown, so a
   * caller applies it once by its identity.
   */
  readonly selection: PhoneSelection | null;
};

/** Which side of the separators between two digits a caret takes. */
type CaretSide =
  /** Right after the digit before it, as after typing or Backspace. */
  | "afterPrevious"
  /** Right before the digit after it, so a forward Delete reaches that digit. */
  | "beforeNext";

/**
 * The caret the latest edit left, placed in the display it proposed. One caret belongs to the
 * record, not to a snapshot: it lasts while the field shows `display`, and the first answer
 * that shows anything else drops it for good, so no later commit can show it again.
 */
type EditCaret = {
  readonly display: string;
  readonly selection: PhoneSelection;
};

/** A parsed number with the values it shows and submits. */
type Snapshot = ProcessedPhoneInput & {
  readonly values: PhoneFieldValues;
};

/**
 * The props that decide how numbers parse and show. `countryCodes` is what the props said;
 * `countries` is the picker rows it resolves to.
 */
type Configuration = {
  readonly metadata: MetadataJson;
  readonly countryCodes: readonly PhoneCountryCode[] | undefined;
  readonly countries: PhoneNumberCountry[];
  readonly autoDetectCountry: boolean;
  readonly international: boolean;
  readonly outputFormat: PhoneNumberFormat;
  readonly formatOnType: boolean;
};

type EditorRecord = {
  readonly configuration: Configuration;
  readonly value: string | undefined;
  readonly defaultValue: string | undefined;
  readonly defaultCountryCode: PhoneCountryCode | undefined;
  readonly preserveOnCountryChange: boolean;
  readonly accepted: Snapshot;
  readonly proposal: Snapshot | null;
  readonly caret: EditCaret | null;
};

const RECORD = Symbol("PhoneEditorState");

/** The editor's state. Read it through {@link view}; change it through the transitions. */
export type PhoneEditorState = { readonly [RECORD]: EditorRecord };

/** Edits that remove what follows the caret, so it waits before the next digit. */
const FORWARD_DELETIONS = new Set([
  "deleteContentForward",
  "deleteWordForward",
  "deleteSoftLineForward",
  "deleteHardLineForward",
  "deleteByCut",
]);

const SIGNIFICANT_REGEX = /[\d+]/;

function wrap(record: EditorRecord): PhoneEditorState {
  return { [RECORD]: record };
}

function sameCodes(
  left: readonly PhoneCountryCode[] | undefined,
  right: readonly PhoneCountryCode[] | undefined
): boolean {
  if (left === undefined || right === undefined) {
    return left === right;
  }
  return left.length === right.length && left.every((code, index) => code === right[index]);
}

/**
 * The configuration for `props`, or `previous` itself when nothing in it changed: metadata by
 * identity, country codes by value, and the four flags. A list written inline in the parent's
 * render therefore keeps its rows. An empty list stays empty, and so throws, rather than
 * reading as no list.
 */
function configure(props: PhoneEditorProps, previous?: Configuration): Configuration {
  const metadata = props.metadata ?? defaultMetadata;
  const countryCodes = props.countries;
  const autoDetectCountry = props.autoDetectCountry ?? true;
  const international = props.international ?? false;
  const outputFormat = props.outputFormat ?? "e164";
  const formatOnType = props.formatOnType ?? false;
  const sameCatalog = previous?.metadata === metadata && sameCodes(previous.countryCodes, countryCodes);
  if (
    previous !== undefined &&
    sameCatalog &&
    previous.autoDetectCountry === autoDetectCountry &&
    previous.international === international &&
    previous.outputFormat === outputFormat &&
    previous.formatOnType === formatOnType
  ) {
    return previous;
  }
  return {
    metadata,
    countryCodes: countryCodes && [...countryCodes],
    countries:
      previous !== undefined && sameCatalog
        ? previous.countries
        : requirePickerCountries(getCountries(metadata, countryCodes)),
    autoDetectCountry,
    international,
    outputFormat,
    formatOnType,
  };
}

function decodeFieldValue(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function snapshot(next: ProcessedPhoneInput, configuration: Configuration): Snapshot {
  const values = resolvePhoneFieldValues({
    ...configuration,
    digits: next.digits,
    parsedNational: next.parsedNational,
    country: next.country.code,
  });
  return { ...next, values };
}

function receiveValue(input: string, country: PhoneNumberCountry, configuration: Configuration): Snapshot {
  return snapshot(
    processInputWithDetection({
      ...configuration,
      input: cleanPhoneInput(decodeFieldValue(input)),
      currentCountry: country,
    }),
    configuration
  );
}

/**
 * A proposal shows while the parent leaves `value` undefined or holds the proposal's output.
 * Under any other value it is out of view from the transition that makes it: the parent's
 * answer arrives as new props, and an answer that repeats the old props rejects it.
 */
function visibleSnapshot({ value, accepted, proposal }: EditorRecord): Snapshot {
  return proposal && (value === undefined || proposal.values.outputValue === value) ? proposal : accepted;
}

/** The caret the field shows, or null when it shows a display other than the caret's. */
function shownCaret(record: EditorRecord): EditCaret | null {
  const { caret } = record;
  return caret && visibleSnapshot(record).values.displayValue === caret.display ? caret : null;
}

function significantOffsets(text: string): number[] {
  const offsets: number[] = [];
  for (let index = 0; index < text.length; index += 1) {
    if (SIGNIFICANT_REGEX.test(text.charAt(index))) offsets.push(index);
  }
  return offsets;
}

/** How many digits and `+` signs follow `offset` in `text`. */
function significantAfter(text: string, offset: number): number {
  return significantOffsets(text).filter((index) => index >= offset).length;
}

/**
 * The offset in `text` with `after` digits or `+` signs after it, on the given side. Offsets
 * are UTF-16 indices, as `setSelectionRange` takes them.
 */
function caretOffset(text: string, after: number, side: CaretSide): number {
  const offsets = significantOffsets(text);
  const before = offsets.length - after;
  if (side === "beforeNext") {
    return offsets[Math.max(0, before)] ?? text.length;
  }
  const previous = before > 0 ? offsets[Math.min(before, offsets.length) - 1] : undefined;
  return previous === undefined ? 0 : previous + 1;
}

/**
 * A proposal over the visible state, which becomes the accepted one behind it. The proposal's
 * caret replaces the record's, so an earlier edit's caret can never show again.
 */
function propose(stored: EditorRecord, proposal: Snapshot, caret: EditCaret | null): PhoneEditorState {
  return wrap({ ...stored, accepted: visibleSnapshot(stored), proposal, caret });
}

/** The snapshot for text entered over the visible state, read from its country. */
function readEntry(stored: EditorRecord, entry: string): Snapshot {
  const next = processInputWithDetection({
    ...stored.configuration,
    input: cleanPhoneInput(entry),
    currentCountry: visibleSnapshot(stored).country,
  });
  return snapshot(next, stored.configuration);
}

/**
 * Whether a number shown in `country` must be read again for a new configuration: its
 * metadata was replaced, or the picker no longer offers its country. A list that only gains
 * or loses other countries keeps the number as entered.
 */
function catalogReplaced(from: Configuration, to: Configuration, country: PhoneNumberCountry): boolean {
  return from.metadata !== to.metadata || !to.countries.some((row) => row.code === country.code);
}

function reformat(
  previous: Snapshot,
  country: PhoneNumberCountry,
  from: Configuration,
  to: Configuration,
  replaced: boolean
): Snapshot {
  if (!replaced) {
    return snapshot({ digits: previous.digits, country, parsedNational: previous.parsedNational }, to);
  }
  // Catalog replacement keeps the existing number's international identity. An
  // unsupported prefix remains visible instead of being reinterpreted in the new country.
  return receiveValue(toInternationalInput(previous, from.metadata), country, to);
}

/**
 * The accepted snapshot for a new value or configuration. An echoed proposal becomes the
 * accepted snapshot; a formatting-only change re-derives values from the existing digits; a
 * catalog replacement, of the metadata or of the picker countries, preserves the number's
 * international identity.
 */
function answer(stored: EditorRecord, value: string | undefined, configuration: Configuration): Snapshot {
  const echoedProposal = stored.proposal?.values.outputValue === value ? stored.proposal : null;
  if (echoedProposal && stored.configuration === configuration) {
    return echoedProposal;
  }
  const previous = echoedProposal ?? visibleSnapshot(stored);
  const country = resolveSelectedCountry(configuration.countries, previous.country.code);
  const replaced = catalogReplaced(stored.configuration, configuration, previous.country);
  if (value !== undefined && stored.value !== value && !echoedProposal) {
    return receiveValue(value, country, configuration);
  }
  if (value !== undefined && replaced) {
    // A controlled value the parent kept: its number reads again by its international form,
    // which keeps the number's identity, unless the field was submitting `value` and that
    // would change it. A `raw` value carries no country, so it then reads again as itself in
    // the country that remains.
    const kept = reformat(previous, country, stored.configuration, configuration, true);
    return kept.values.outputValue === value || previous.values.outputValue !== value
      ? kept
      : receiveValue(value, country, configuration);
  }
  return reformat(previous, country, stored.configuration, configuration, replaced);
}

/**
 * The props the record keeps as given, outside the configuration and value, with
 * `preserveOnCountryChange` defaulted.
 */
function readDefaults(
  props: PhoneEditorProps
): Pick<EditorRecord, "defaultValue" | "defaultCountryCode" | "preserveOnCountryChange"> {
  return {
    defaultValue: props.defaultValue,
    defaultCountryCode: props.defaultCountryCode,
    preserveOnCountryChange: props.preserveOnCountryChange ?? false,
  };
}

/**
 * The state for a field's first props: the controlled value, else the default, read in the
 * default country.
 *
 * @param props - The field's props.
 * @returns The initial state.
 * @throws When the props leave no picker country, a configuration defect.
 */
export function create(props: PhoneEditorProps): PhoneEditorState {
  const configuration = configure(props);
  return wrap({
    ...readDefaults(props),
    configuration,
    value: props.value,
    accepted: receiveValue(
      props.value ?? props.defaultValue ?? "",
      resolveSelectedCountry(configuration.countries, props.defaultCountryCode),
      configuration
    ),
    proposal: null,
    caret: null,
  });
}

/**
 * Fold new props into the state. A proposal the parent echoes becomes the accepted state, one
 * it rejects stays out of view, and a new value, configuration or catalog is read as described
 * on {@link PhoneEditorProps}. The latest edit's caret lasts while the field shows the display
 * the edit proposed, whatever value the parent stored, and is dropped for good by the first
 * props that show another display.
 *
 * @param state - The current state.
 * @param props - The field's props now.
 * @returns `state` itself when nothing changed, else the next state.
 * @throws When the props leave no picker country, a configuration defect.
 */
export function reconcile(state: PhoneEditorState, props: PhoneEditorProps): PhoneEditorState {
  const stored = state[RECORD];
  const configuration = configure(props, stored.configuration);
  const sameAnswer = configuration === stored.configuration && stored.value === props.value;
  if (
    sameAnswer &&
    stored.caret === shownCaret(stored) &&
    stored.defaultValue === props.defaultValue &&
    stored.defaultCountryCode === props.defaultCountryCode &&
    stored.preserveOnCountryChange === (props.preserveOnCountryChange ?? false)
  ) {
    return state;
  }
  const next: EditorRecord = { ...stored, ...readDefaults(props) };
  const answered: EditorRecord = sameAnswer
    ? next
    : {
        ...next,
        configuration,
        value: props.value,
        accepted: answer(next, props.value, configuration),
        proposal: null,
      };
  return wrap({ ...answered, caret: shownCaret(answered) });
}

/**
 * Propose what the user typed. The caret is kept as the digits after each end of the
 * selection: a forward deletion leaves it before the next digit, any other edit after the
 * previous one. No caret is kept when the display is what was typed.
 *
 * @param state - The current state.
 * @param change - The input's value and selection after the change.
 * @returns The state with the edit proposed.
 */
export function edit(
  state: PhoneEditorState,
  { value, selectionStart, selectionEnd, selectionDirection, inputType }: PhoneEdit
): PhoneEditorState {
  const side: CaretSide =
    inputType !== null && FORWARD_DELETIONS.has(inputType) ? "beforeNext" : "afterPrevious";
  const stored = state[RECORD];
  const next = readEntry(stored, value);
  const display = next.values.displayValue;
  // The caret is kept as the digits after each end, which the new display keeps even where
  // its separators or prefix change.
  const caret: EditCaret | null =
    display !== value && selectionStart !== null && selectionEnd !== null
      ? {
          display,
          selection: {
            start: caretOffset(display, significantAfter(value, selectionStart), side),
            end: caretOffset(display, significantAfter(value, selectionEnd), side),
            direction: selectionDirection,
          },
        }
      : null;
  return propose(stored, next, caret);
}

/**
 * Propose pasted text in place of the number, with no caret to restore.
 *
 * @param state - The current state.
 * @param text - The clipboard text.
 * @returns The state with the paste proposed.
 */
export function paste(state: PhoneEditorState, text: string): PhoneEditorState {
  const stored = state[RECORD];
  return propose(stored, readEntry(stored, text), null);
}

/**
 * Propose a picked country. The digits clear unless `preserveOnCountryChange` keeps them.
 *
 * @param state - The current state.
 * @param code - The picked country's code.
 * @returns `state` itself for the shown country, no country or one the picker lacks, else
 * the state with the pick proposed.
 */
export function selectCountry(state: PhoneEditorState, code: CountryCode | undefined): PhoneEditorState {
  const stored = state[RECORD];
  const current = visibleSnapshot(stored);
  if (!code || code === current.country.code) return state;
  const country = stored.configuration.countries.find((row) => row.code === code);
  if (!country) return state;
  return propose(
    stored,
    snapshot(
      stored.preserveOnCountryChange
        ? { digits: current.digits, country, parsedNational: current.parsedNational }
        : { digits: "", country },
      stored.configuration
    ),
    null
  );
}

/**
 * Native form reset for an uncontrolled field, with no proposal. A default number, `""`
 * included, is read again as on mount, in the default country and under the current
 * configuration, so a later formatting or catalog change shows in it. Without one, the
 * digits empty and the visible country stays.
 *
 * @param state - The current state.
 * @returns The reset state.
 */
export function reset(state: PhoneEditorState): PhoneEditorState {
  const stored = state[RECORD];
  const { configuration, defaultValue } = stored;
  return wrap({
    ...stored,
    accepted:
      defaultValue !== undefined
        ? receiveValue(
            defaultValue,
            resolveSelectedCountry(configuration.countries, stored.defaultCountryCode),
            configuration
          )
        : snapshot({ digits: "", country: visibleSnapshot(stored).country }, configuration),
    proposal: null,
    caret: null,
  });
}

/**
 * What the field shows for a state.
 *
 * @param state - The state to read.
 * @returns The display, output, country, picker rows and the caret to restore.
 */
export function view(state: PhoneEditorState): PhoneEditorView {
  const stored = state[RECORD];
  const shown = visibleSnapshot(stored);
  const { displayValue, outputValue } = shown.values;
  return {
    displayValue,
    outputValue,
    country: shown.country,
    countries: stored.configuration.countries,
    selection: shownCaret(stored)?.selection ?? null,
  };
}

/**
 * The output value of the latest proposal, for `onChange`, when it differs from the value the
 * parent holds: the `value` prop of a controlled field, compared as given, or the output an
 * uncontrolled field showed before the proposal. A transition's state may not show its
 * proposal, since a controlled field shows it only once the parent echoes it.
 *
 * One rule covers every proposal, edit, paste, country pick and the hydration edit alike,
 * because it is a rule about the output: a call that repeats the parent's value tells it
 * nothing. Deleting a separator re-formats the display and proposes the same number, so it
 * calls nothing, and its caret still shows from the state. A parent that stores another form of
 * the number, such as national digits under `outputFormat="e164"`, holds a value that differs
 * from every proposal and so hears each one.
 *
 * @param state - The state a transition returned.
 * @returns The latest proposal's output value, or null when the state holds no proposal or the
 * proposal's output equals the value the parent holds.
 */
export function proposedValue(state: PhoneEditorState): string | null {
  const { proposal, value, accepted } = state[RECORD];
  if (!proposal) return null;
  // `propose` made the accepted snapshot the one shown before the proposal, so without a
  // `value` it holds the output already shown.
  const held = value ?? accepted.values.outputValue;
  return proposal.values.outputValue === held ? null : proposal.values.outputValue;
}
