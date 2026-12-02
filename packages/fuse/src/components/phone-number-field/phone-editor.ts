import type { CountryCode, MetadataJson } from "libphonenumber-js/core";

import type { CountryObservation } from "./phone-country-notices";
import { resolveSelectedCountry } from "./phone-engine";
import type { ParsePins, PhoneCountryCode, PhoneNumberCountry, PhoneNumberFormat } from "./phone-engine";
import { adoptedNumber, pendingProposal, proposalFate, waitingFor, waitsUnchanged } from "./phone-proposal";
import type { JudgedProps, PendingProposal, WaitingProposal } from "./phone-proposal";
import {
  carry,
  catalogReplaced,
  configure,
  isSameNumber,
  keptDraft,
  moveInto,
  offeredCountry,
  pinReads,
  prefixCountry,
  readEntry as readEntryIn,
  readInternationalIn,
  readValueIn,
  receiveValue,
  snapshot,
} from "./phone-snapshot";
import type { Configuration, Snapshot } from "./phone-snapshot";

/**
 * The phone editor: every change to the typed number, its country and the caret, as pure
 * transitions over an opaque {@link PhoneEditorState}. An edit, paste or country pick becomes a
 * proposal, which shows while the parent leaves `value` undefined or echoes the proposal's
 * output, and, when it moves the country, leaves `countryCode` undefined or echoes that country.
 * `reconcile` folds new props in; `view` reads what the field shows, `proposedValue` the output
 * a transition just proposed, `steeredNotice` what a `countryCode` change proposed, and
 * `observeCountry` what `phone-country-notices` needs to decide what `onCountryChange` hears.
 */

/** The props the editor reads, as `PhoneNumberField` takes them. */
export type PhoneEditorProps = {
  /** The authoritative controlled value, URI-decoded when received. */
  readonly value?: string;
  /** The initial number of an uncontrolled field, and the target of its form reset. */
  readonly defaultValue?: string;
  /** The initial country, and the country a reset reads its default in. */
  readonly defaultCountryCode?: PhoneCountryCode;
  /**
   * The authoritative controlled country, in place of `defaultCountryCode`. A change acts like a
   * pick, except that a controlled `value` which names its own country keeps it.
   */
  readonly countryCode?: PhoneCountryCode;
  /** The catalog numbers parse with. */
  readonly metadata?: MetadataJson;
  /** The codes the picker offers, compared by value. */
  readonly countries?: readonly PhoneCountryCode[];
  /** Whether the editor detects the country from a `+` or `00` prefix. */
  readonly autoDetectCountry?: boolean;
  /** Whether the display keeps entered digits and international prefixes. */
  readonly international?: boolean;
  /** The format of the output value. */
  readonly outputFormat?: PhoneNumberFormat;
  /** Whether the display formats as the user types. */
  readonly formatOnType?: boolean;
  /** Whether the digits stay when the country changes. */
  readonly preserveOnCountryChange?: boolean;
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
  /** The `inputType` of the change's `InputEvent`, or `null` for any other event. */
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
   * The picker countries, in catalog order. It stays the same array until the catalog changes. It
   * is read-only, since the editor keeps reading the configuration through it.
   */
  readonly countries: ReadonlyArray<Readonly<PhoneNumberCountry>>;
  /**
   * Where the latest edit left the caret, while the field shows the display it proposed, or
   * `null` to leave the caret alone. It stays the same object for as long as that edit's caret
   * lasts, and is a new one for each edit, even one that proposes the display already shown, so a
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

type EditorRecord = {
  readonly configuration: Configuration;
  readonly value: string | undefined;
  readonly defaultValue: string | undefined;
  readonly defaultCountryCode: PhoneCountryCode | undefined;
  readonly countryCode: PhoneCountryCode | undefined;
  readonly preserveOnCountryChange: boolean;
  readonly accepted: Snapshot;
  /** The proposal waiting for the parent, or `null` when none waits. */
  readonly waiting: WaitingProposal | null;
  readonly caret: EditCaret | null;
  /**
   * The output the latest `countryCode` change proposed, until a transition replaces it or later
   * props change `value`.
   */
  readonly steered: SteeredNotice | null;
  /**
   * How many transitions led to this state: 0 for a new field, one more for each transition. A
   * caller that sees states out of order, as the hook's notices do, tells the older one by it.
   */
  readonly version: number;
};

const NOTICE = Symbol("notice");

/**
 * The identity of one output a props change proposed: the number a `countryCode` pick leaves,
 * cleared or kept under `preserveOnCountryChange`, or the number of an uncontrolled proposal the
 * props show only now. Later states that carry the notice return the same object, and each change
 * makes a new one, so the hook sends it once by its identity. It has no readable output;
 * {@link steeredNotice} gives the one `onChange` hears.
 */
export type ValueNotice = { readonly [NOTICE]: true };

/** A steered notice, its proposed output and the output it was compared with. */
type SteeredNotice = ValueNotice & {
  /** The output the props proposed. */
  readonly output: string;
  /**
   * The value the parent held then: `value`, or for an uncontrolled number the output
   * {@link noticeBaseline} gave.
   */
  readonly previousOutput: string;
};

/** A new notice for `output`, which differs from `previousOutput`. */
function steer(output: string, previousOutput: string): SteeredNotice {
  return { [NOTICE]: true, output, previousOutput };
}

/** A steered notice as a commit of a state delivers it to `onChange`. */
export type SteeredRead = {
  /** The notice's key, the same object for every state that carries it. */
  readonly notice: ValueNotice;
  /** The output `onChange` hears for the notice, or `null` when the field reports nothing for it. */
  readonly output: string | null;
};

const OPEN = Symbol("open");

/**
 * The editor's state. Read it through {@link view}; change it through the transitions. Beside its
 * record, each state pins the parses of the record's numbers and value. The editor reconciles
 * during render, and React may discard a render. A parser-wide set of pins that the latest
 * transition made could then belong to a state that never commits. Because each state keeps its
 * own pins, its parses survive any history of other states, committed or discarded, and a read
 * of an older state finds them.
 *
 * The record and pins are private fields, and `[OPEN]` is the only way to reach them. No
 * transition or read can reach a record without first restoring its pins, so the parse budget
 * does not depend on each export remembering to restore them. The module exports only the type
 * and keeps the symbol that keys the entry, so no other module can build a state or open one.
 */
class PhoneEditorState {
  readonly #record: EditorRecord;
  readonly #pins: ParsePins;

  /** Creates the state for `record` and pins its parses. Every transition returns through it. */
  constructor(record: EditorRecord) {
    const { configuration, value, accepted, waiting } = record;
    this.#record = record;
    this.#pins = pinReads(
      configuration,
      value,
      waiting ? [accepted, waiting.proposal, waiting.adoption, waiting.kept] : [accepted]
    );
  }

  /** Restores this state's pins and returns its record. Every transition and read starts here. */
  [OPEN](): EditorRecord {
    this.#record.configuration.parser.restore(this.#pins);
    return this.#record;
  }
}

export type { PhoneEditorState };

/** Edits that remove what follows the caret, so it waits before the next digit. */
const FORWARD_DELETIONS = new Set([
  "deleteContentForward",
  "deleteWordForward",
  "deleteSoftLineForward",
  "deleteHardLineForward",
  "deleteByCut",
]);

const SIGNIFICANT_REGEX = /[\d+]/;

/** `record` as the state that follows `stored`, one version on. */
function succeed(stored: EditorRecord, record: EditorRecord): PhoneEditorState {
  return new PhoneEditorState({ ...record, version: stored.version + 1 });
}

/** A controlled value and the offered country its own prefix names. */
type NamedValue = {
  readonly value: string;
  readonly country: PhoneNumberCountry;
};

/**
 * The country a controlled `value` names under a controlled `countryCode`, with detection on. It
 * is the offered country that the value's own `+` or `00` prefix detects. It reads the value
 * string as a whole, never a snapshot of a national entry, whose parse would give a partial number
 * the picker's country. A value without a prefix, which `raw` or `national` output usually is,
 * names none, whatever country the field showed its digits in. Without a controlled country the
 * shown country follows the proposal and picker as before, so a value names none.
 */
function valueCountry({ value, countryCode, configuration }: EditorRecord): NamedValue | null {
  if (value === undefined || countryCode === undefined || !configuration.autoDetectCountry) return null;
  const country = offeredCountry(configuration, prefixCountry(value, configuration));
  return country === undefined ? null : { value, country };
}

/** The country a controlled `countryCode` resolves to in the record's catalog. */
function controlledCountry({
  countryCode,
  configuration,
}: Pick<EditorRecord, "countryCode" | "configuration">): PhoneNumberCountry | null {
  return countryCode === undefined ? null : resolveSelectedCountry(configuration.countries, countryCode);
}

/**
 * The country the field shows, in one precedence order, for the record's props:
 *
 * 1. the country the controlled `value` names, under a controlled `countryCode`;
 * 2. else the country of `held`, a proposal whose output the parent holds, when the parent
 *    leaves `countryCode` undefined or sets it to that country;
 * 3. else the country `countryCode` resolves to in the current catalog;
 * 4. else the country of `number`, the snapshot the field shows otherwise.
 *
 * Acceptance, steering, catalog changes and notifications all follow from it.
 */
function shownCountry(record: EditorRecord, held: Snapshot | null, number: Snapshot): PhoneNumberCountry {
  const controlled = controlledCountry(record);
  const heldCountry =
    held && (controlled === null || held.country.code === controlled.code) ? held.country : null;
  return valueCountry(record)?.country ?? heldCountry ?? controlled ?? number.country;
}

/**
 * Whether the record shows its waiting proposal. An uncontrolled value passes the number check. A
 * controlled value passes when it equals the `output` of the proposal's reading. The shown country,
 * with the proposal held, must also be the proposal's country. A proposal that fails these checks
 * is out of view from the transition that creates it, and {@link proposalFate} decides whether it
 * waits on.
 */
function shows(record: EditorRecord): boolean {
  const { waiting } = record;
  return waiting !== null && showsProposal(record, waiting.proposal, waiting.reading.output);
}

/** Whether `record` would show `proposal`, whose reading's output is `output`, as {@link shows} says. */
function showsProposal(record: EditorRecord, proposal: Snapshot, output: string): boolean {
  const { value, accepted } = record;
  const held = value === undefined || value === output;
  return held && shownCountry(record, proposal, accepted).code === proposal.country.code;
}

/**
 * Whether the field already shows the number of `proposal`, a new proposal over `record`, in the
 * proposal's country, under a controlled `value` and a `countryCode` other than that country. The
 * field shows the proposal itself, or the accepted number when that is the same number in the
 * same country. It compares the `countryCode` the parent gives, as the country notices do, not
 * the country it resolves to: a code the catalog does not offer still differs from the proposal's.
 */
function alreadyShows(record: EditorRecord, proposal: Snapshot): boolean {
  const { value, countryCode, accepted } = record;
  const { country } = proposal;
  if (value === undefined || countryCode === undefined || countryCode === country.code) return false;
  if (showsProposal(record, proposal, proposal.values.outputValue)) return true;
  return accepted.country.code === country.code && isSameNumber(accepted, proposal);
}

function visibleSnapshot(record: EditorRecord): Snapshot {
  const { waiting, accepted } = record;
  return waiting && shows(record) ? waiting.proposal : accepted;
}

/** The caret the field shows, or `null` when it shows a display other than the caret's. */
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
  const accepted = visibleSnapshot(stored);
  const start = {
    outputBefore: accepted.values.outputValue,
    alreadyShown: alreadyShows({ ...stored, accepted }, proposal),
  };
  return succeed(stored, {
    ...stored,
    accepted,
    waiting: waitingFor(proposal, stored.configuration, start),
    caret,
    steered: null,
  });
}

/**
 * The output of the record's proposal when it differs from the value the parent holds: the
 * `value` prop, or without one the accepted output, which a proposal made over the visible
 * state holds as the output shown before it. An uncontrolled number reports only what the
 * field shows, so a proposal it does not show yet reports nothing; the props that show it
 * report it through `steered`.
 */
function proposalOutput(record: EditorRecord): string | null {
  const { waiting, value, accepted } = record;
  if (!waiting || (value === undefined && !shows(record))) return null;
  const output = waiting.proposal.values.outputValue;
  return output === (value ?? accepted.values.outputValue) ? null : output;
}

/** The snapshot for text entered over the visible state, read from its country. */
function readEntry(stored: EditorRecord, entry: string): Snapshot {
  return readEntryIn(entry, visibleSnapshot(stored).country, stored.configuration);
}

/** The props that shape later resets and picks only, never what the field shows now. */
type Settings = Pick<EditorRecord, "defaultValue" | "defaultCountryCode" | "preserveOnCountryChange">;

/** The settings the props give, with `preserveOnCountryChange` defaulted. */
function readSettings(props: PhoneEditorProps): Settings {
  return {
    defaultValue: props.defaultValue,
    defaultCountryCode: props.defaultCountryCode,
    preserveOnCountryChange: props.preserveOnCountryChange ?? false,
  };
}

function sameSettings(left: Settings, right: Settings): boolean {
  return (
    left.defaultValue === right.defaultValue &&
    left.defaultCountryCode === right.defaultCountryCode &&
    left.preserveOnCountryChange === right.preserveOnCountryChange
  );
}

/**
 * The number a field reads from its first props or a reset: the controlled value, with
 * detection, in the controlled country, else the default one; an uncontrolled default under a
 * controlled country in that country without detection, since only a controlled value names a
 * country over `countryCode`; else the default in the default country.
 */
function readInitial(
  record: Pick<EditorRecord, "configuration" | "value" | "countryCode">,
  input: string,
  fallback: PhoneNumberCountry
): Snapshot {
  const { configuration, value } = record;
  const controlled = controlledCountry(record);
  if (value === undefined && controlled) return readValueIn(input, controlled, configuration);
  return receiveValue(input, controlled ?? fallback, configuration);
}

/**
 * The state for a field's first props, read as {@link readInitial} says.
 *
 * @param props - The field's props.
 * @returns The initial state.
 * @throws When the props leave no picker country, a configuration defect.
 */
export function create(props: PhoneEditorProps): PhoneEditorState {
  const configuration = configure(props);
  const { value, countryCode } = props;
  const accepted = readInitial(
    { configuration, value, countryCode },
    value ?? props.defaultValue ?? "",
    resolveSelectedCountry(configuration.countries, props.defaultCountryCode)
  );
  return new PhoneEditorState({
    ...readSettings(props),
    configuration,
    value,
    countryCode,
    accepted,
    waiting: null,
    caret: null,
    steered: null,
    version: 0,
  });
}

/**
 * The waiting proposal when the new props show it, to become the accepted number, else `null`.
 * Releasing `countryCode` judges it as if the parent had set the country shown before, so the
 * field keeps showing it; releasing `value` accepts nothing, and drops a proposal the parent held
 * its value against, as releasing `countryCode` keeps the shown country. A release that comes with
 * a metadata replacement still takes a proposal the held value shows, through {@link settleProps}.
 */
function adoptedProposal(stored: EditorRecord, next: EditorRecord, before: Snapshot): WaitingProposal | null {
  const { waiting } = stored;
  if (waiting === null || (stored.value !== undefined && next.value === undefined)) return null;
  const judge =
    stored.countryCode !== undefined && next.countryCode === undefined
      ? { ...next, countryCode: before.country.code }
      : next;
  return shows(judge) ? waiting : null;
}

/** The record as {@link proposalFate} judges it: its props and the countries they name. */
function judged(record: EditorRecord): JudgedProps {
  const { value, countryCode, configuration } = record;
  const controlled = controlledCountry(record);
  const named = valueCountry(record)?.country ?? null;
  return { value, countryCode, configuration, controlled, named };
}

/**
 * The country new props pick, or `null`; the one place the props pick a country, which clears the
 * number unless `preserveOnCountryChange` keeps it. A clearing pick is a move of the controlled
 * country itself: a new code, or a catalog that resolves the same code to another country; a
 * catalog, detection or metadata change that leaves it in place keeps the number, and a country
 * answer to a pending proposal is no pick of its own. A value that names its country shows there
 * instead, so no pick moves it. Call it only for props that neither show the proposal nor bring a
 * new value.
 */
function pickedCountry(
  stored: EditorRecord,
  next: EditorRecord,
  before: Snapshot,
  pending: PendingProposal | null
): PhoneNumberCountry | null {
  const controlled = controlledCountry(next);
  return controlled !== null &&
    pending?.country !== "answered" &&
    valueCountry(next) === null &&
    controlledCountry(stored)?.code !== controlled.code &&
    before.country.code !== controlled.code
    ? controlled
    : null;
}

/**
 * The accepted number for new props that pick no country: the proposal they show, else a new
 * controlled value, read in the controlled country, else the shown one, else the number shown
 * before. Under a controlled country the props alone decide where that number goes: the country
 * the value names, else the controlled one. When it moves there, or a replaced catalog reads it
 * again, deciding that first reads the number once, there, rather than carrying it into the
 * configuration and reading it again; no snapshot is built only to be replaced. A national
 * draft that stays in its country under a replaced catalog keeps its digits as entered when they
 * still submit the controlled value.
 */
function placeNumber(
  stored: EditorRecord,
  next: EditorRecord,
  before: Snapshot,
  adopted: WaitingProposal | null,
  newValue: string | null
): Snapshot {
  const { configuration, value } = next;
  const controlled = controlledCountry(next);
  if (adopted) return adoptedNumber(stored, next, adopted);
  if (newValue !== null) {
    const country = controlled ?? resolveSelectedCountry(configuration.countries, before.country.code);
    return receiveValue(newValue, country, configuration);
  }
  const named = controlled === null ? null : valueCountry(next);
  const target = named?.country ?? controlled;
  if (
    target === null ||
    (target.code === resolveSelectedCountry(configuration.countries, before.country.code).code &&
      !catalogReplaced(stored.configuration, configuration, before.country))
  ) {
    return carry(stored.configuration, configuration, before, value);
  }
  if (value !== undefined) {
    const draft = keptDraft(stored.configuration, configuration, before, target, value);
    if (draft !== null) return draft;
  }
  if (named !== null) return receiveValue(named.value, named.country, configuration);
  if (value !== undefined) return realign(next, before, target);
  return moveInto(stored.configuration, configuration, before, target);
}

/**
 * The record with its accepted number in the country {@link shownCountry} requires of it: read
 * in the country the value names, else read again as it stands, so it keeps its international
 * identity beside that country.
 */
function alignToPrecedence(record: EditorRecord): EditorRecord {
  const { accepted } = record;
  const named = valueCountry(record);
  const country = named?.country ?? controlledCountry(record) ?? accepted.country;
  if (accepted.country.code === country.code) return record;
  return {
    ...record,
    accepted: named
      ? receiveValue(named.value, named.country, record.configuration)
      : realign(record, accepted, country),
  };
}

/**
 * The record for new props, from one rule: the accepted number comes from a proposal the new
 * props show, else a new controlled value, else the number shown before; then its country is
 * the one {@link shownCountry} derives. When that country moved for the shown number, by a new
 * `countryCode` or a catalog that resolves it elsewhere, the move is a pick of it, from the
 * number shown before, so the catalog's own move of the number never stands in for the pick.
 * A waiting proposal's fate is {@link proposalFate}'s. Notifications come from the same
 * transition: a pick's output, or an uncontrolled proposal that showed only now. An uncontrolled
 * number's notice compares with the output {@link noticeBaseline} gives.
 */
function settle(stored: EditorRecord, next: EditorRecord): EditorRecord {
  const before = visibleSnapshot(stored);
  const { value } = next;
  const adopted = adoptedProposal(stored, next, before);
  const newValue = adopted === null && value !== undefined && value !== stored.value ? value : null;
  const pending = pendingProposal(stored, next);
  const previousOutput = noticeBaseline(stored, next, before, pending);
  // The pick is decided before any snapshot is built, so the number is read once, in the country
  // picked, never carried first into the catalog it then leaves.
  const picked = adopted === null && newValue === null ? pickedCountry(stored, next, before, pending) : null;
  if (picked !== null) return pick(next, before, picked, previousOutput);
  const accepted = placeNumber(stored, next, before, adopted, newValue);
  const waiting = adopted === null && pending !== null ? proposalFate(stored, judged(next), pending) : null;
  const aligned = alignToPrecedence({ ...next, accepted, waiting });
  if (adopted && value === undefined && !shows(stored)) {
    // An uncontrolled proposal shows only now, so `onChange` hears it only now.
    const output = aligned.accepted.values.outputValue;
    return output === previousOutput ? aligned : { ...aligned, steered: steer(output, previousOutput) };
  }
  return aligned;
}

/**
 * The output that an uncontrolled number's notice from `next` compares with. While a proposal
 * waits out of view, a format, metadata or catalog change re-formats the shown number without a
 * notice. So when `next` sets a new `countryCode` that steers, and the catalog still offers the
 * proposal's country, the notice compares with the output from before the proposal, whether that
 * change came first or with the new code. Otherwise it compares with the output of `before`. A new
 * code steers when the catalog offers it, or when it resolves there to another country than the old
 * code does.
 */
function noticeBaseline(
  stored: EditorRecord,
  next: EditorRecord,
  before: Snapshot,
  pending: PendingProposal | null
): string {
  const shownOutput = before.values.outputValue;
  if (pending === null || pending.country === "unchanged" || stored.value !== undefined || shows(stored)) {
    return shownOutput;
  }
  const controlled = controlledCountry(next);
  return controlled !== null &&
    (offeredCountry(next.configuration, next.countryCode) !== undefined ||
      controlledCountry({ ...next, countryCode: stored.countryCode })?.code !== controlled.code)
    ? pending.waiting.reading.outputBefore
    : shownOutput;
}

/**
 * `accepted` read again in `country` without detection: a controlled value as it stands, else
 * the number's international form. At most one parse, and never a pick: the output keeps the
 * number.
 */
function realign(record: EditorRecord, accepted: Snapshot, country: PhoneNumberCountry): Snapshot {
  const { value, configuration } = record;
  if (value !== undefined) return readValueIn(value, country, configuration);
  return readInternationalIn(accepted, country, configuration);
}

/**
 * `current` picked into `country`: its digits kept when `preserveOnCountryChange` says so, else
 * cleared. A preserved national draft keeps its digits as typed.
 */
function pickedSnapshot(
  { configuration, preserveOnCountryChange }: Pick<EditorRecord, "configuration" | "preserveOnCountryChange">,
  current: Snapshot,
  country: PhoneNumberCountry
): Snapshot {
  return snapshot(
    preserveOnCountryChange
      ? { digits: current.digits, country, parsedNational: current.parsedNational }
      : { digits: "", country },
    configuration
  );
}

/**
 * A pick of `country` by the props, over `before`, the number shown before them: the digits
 * clear unless `preserveOnCountryChange` keeps them. An uncontrolled number takes the pick at
 * once. A controlled value, which names no offered country here, is read as it stands in
 * `country`, and the pick is proposed over it, to show once the parent echoes its output. The
 * pick's output, when it differs from the value the parent holds, waits in `steered` for
 * `onChange`. For an uncontrolled number that value is `previousOutput`, as {@link noticeBaseline}
 * gives it. At most one parse, the number read in `country`. An uncontrolled pick that clears the
 * digits parses nothing.
 */
function pick(
  record: EditorRecord,
  before: Snapshot,
  country: PhoneNumberCountry,
  previousOutput: string
): EditorRecord {
  const { configuration, value, preserveOnCountryChange } = record;
  if (value === undefined) {
    const picked = pickedSnapshot(record, before, country);
    const output = picked.values.outputValue;
    return {
      ...record,
      accepted: picked,
      waiting: null,
      steered: output === previousOutput ? record.steered : steer(output, previousOutput),
    };
  }
  const read = readValueIn(value, country, configuration);
  const picked = preserveOnCountryChange ? read : snapshot({ digits: "", country }, configuration);
  const output = picked.values.outputValue;
  return {
    ...record,
    accepted: read,
    // The pick clears the digits, so the field never showed its number.
    waiting:
      picked === read
        ? null
        : waitingFor(picked, configuration, { outputBefore: before.values.outputValue, alreadyShown: false }),
    // As a pick through the picker: nothing for `onChange` only when the output is the value the
    // parent holds. A parent that stores another form of the number hears it.
    steered: output === value ? record.steered : steer(output, value),
  };
}

/**
 * Folds new props into the state, as {@link settle} says. A proposal the parent echoes becomes
 * the accepted state, one it rejects stays out of view, and a new value, configuration or
 * catalog is read as described on {@link PhoneEditorProps}. Props that keep the value, the
 * configuration and `countryCode` show what they showed: a waiting proposal stays, unless it can
 * never show. The latest edit's caret lasts while the field shows the display the edit proposed,
 * whatever value the parent stored, and is dropped for good by the first props that show another
 * display.
 *
 * @param state - The current state.
 * @param props - The field's props now.
 * @returns `state` itself when nothing changed, else the next state.
 * @throws When the props leave no picker country, a configuration defect.
 */
export function reconcile(state: PhoneEditorState, props: PhoneEditorProps): PhoneEditorState {
  const stored = state[OPEN]();
  const configuration = configure(props, stored.configuration);
  const settings = readSettings(props);
  const changesReading =
    configuration !== stored.configuration ||
    props.value !== stored.value ||
    props.countryCode !== stored.countryCode;
  const record = changesReading
    ? settleProps(stored, {
        ...stored,
        ...settings,
        configuration,
        value: props.value,
        countryCode: props.countryCode,
        // A new `value` answers the notice from earlier props. A visible field has delivered that
        // notice in the effect of the commit that made it, which React runs before it renders
        // again. Behind a hidden Activity the notice has not reached `onChange` yet, and would
        // overwrite the new value. `settle` runs after the notice is dropped, so a notice these
        // props make still stands.
        steered: props.value === stored.value ? stored.steered : null,
      })
    : kept(stored, settings);
  const caret = shownCaret(record);
  return record === stored && caret === stored.caret ? state : succeed(stored, { ...record, caret });
}

/**
 * The record for new props that change how the number reads, as {@link settle} gives it. A render
 * that releases `value` and replaces the metadata, under a `countryCode` that resolves where it
 * did, settles twice: first as the render that replaces the metadata with the previous `value`
 * still held, then as the release. So the release starts from the number that render shows, and
 * the field submits the same number whether the replacement came a render earlier or with the
 * release (#1015). A country control that starts or moves in this render settles once, from the
 * number shown before, under the pick rules {@link settle} follows. For example, an FI-controlled
 * field that already shows `+46701234567` as an SE number, given new metadata and released with
 * `countryCode="SE"`, keeps the number and sends no pick notice.
 */
function settleProps(stored: EditorRecord, next: EditorRecord): EditorRecord {
  const releasesWithReplacement =
    stored.value !== undefined &&
    next.value === undefined &&
    stored.configuration.metadata !== next.configuration.metadata &&
    stored.countryCode !== undefined &&
    controlledCountry(next)?.code === controlledCountry(stored)?.code;
  return releasesWithReplacement
    ? settle(settle(stored, { ...next, value: stored.value }), next)
    : settle(stored, next);
}

/**
 * The record for props that change only settings, or nothing: `stored` itself unless a setting
 * changed or the waiting proposal ended.
 */
function kept(stored: EditorRecord, settings: Settings): EditorRecord {
  const { waiting } = stored;
  const ends = waiting !== null && !waitsUnchanged(judged(stored), waiting);
  if (!ends && sameSettings(stored, settings)) return stored;
  return { ...stored, ...settings, waiting: ends ? null : waiting };
}

/**
 * Proposes what the user typed. The editor keeps the caret as the digits after each end of the
 * selection: a forward deletion leaves it before the next digit, any other edit after the
 * previous one. The editor keeps no caret when the display matches what the user typed.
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
  const stored = state[OPEN]();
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
 * Proposes pasted text in place of the number, with no caret to restore.
 *
 * @param state - The current state.
 * @param text - The clipboard text.
 * @returns The state with the paste proposed.
 */
export function paste(state: PhoneEditorState, text: string): PhoneEditorState {
  const stored = state[OPEN]();
  return propose(stored, readEntry(stored, text), null);
}

/**
 * Proposes a picked country. The digits clear unless `preserveOnCountryChange` keeps them.
 *
 * @param state - The current state.
 * @param code - The picked country's code.
 * @returns `state` itself for the shown country, no country or one the picker lacks, else
 * the state with the pick proposed.
 */
export function selectCountry(state: PhoneEditorState, code: CountryCode | undefined): PhoneEditorState {
  const stored = state[OPEN]();
  const current = visibleSnapshot(stored);
  if (!code || code === current.country.code) return state;
  const country = offeredCountry(stored.configuration, code);
  if (!country) return state;
  return propose(stored, pickedSnapshot(stored, current, country), null);
}

/**
 * Resets an uncontrolled field for a native form reset, with no proposal. The editor reads a
 * default number again, including `""`, as on mount through {@link readInitial}, under the current
 * configuration, so a later formatting or catalog change shows in it.
 * Without one, the digits empty in the controlled country, else the visible one.
 *
 * @param state - The current state.
 * @returns The reset state.
 */
export function reset(state: PhoneEditorState): PhoneEditorState {
  const stored = state[OPEN]();
  const { configuration, defaultValue } = stored;
  return succeed(stored, {
    ...stored,
    accepted:
      defaultValue !== undefined
        ? readInitial(
            stored,
            defaultValue,
            resolveSelectedCountry(configuration.countries, stored.defaultCountryCode)
          )
        : snapshot(
            { digits: "", country: controlledCountry(stored) ?? visibleSnapshot(stored).country },
            configuration
          ),
    waiting: null,
    caret: null,
    steered: null,
  });
}

/**
 * What the field shows for a state.
 *
 * @param state - The state to read.
 * @returns The display, output, country, picker rows and the caret to restore.
 */
export function view(state: PhoneEditorState): PhoneEditorView {
  const stored = state[OPEN]();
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
 * The output a state from {@link edit}, {@link paste} or {@link selectCountry} sends `onChange`,
 * never read on a {@link reconcile} state: its proposal's output value, when it differs from the
 * value the parent holds, the `value` prop of a controlled field, compared as given, or the output
 * an uncontrolled field showed before the proposal. A controlled field shows that proposal only
 * once the parent echoes it. An uncontrolled number's proposal that moves the
 * country against a controlled `countryCode` reports nothing here: it shows, and reports through
 * {@link steeredNotice}, once the parent sets that country.
 *
 * One rule covers every proposal, edit, paste, country pick and the hydration edit alike,
 * because it is a rule about the output: a call that repeats the parent's value tells it
 * nothing. Deleting a separator re-formats the display and proposes the same number, so it
 * calls nothing, and its caret still shows from the state. A parent that stores another form of
 * the number, such as national digits under `outputFormat="e164"`, holds a value that differs
 * from every proposal and so hears each one.
 *
 * @param state - The state a proposing transition returned.
 * @returns The proposal's output, or `null` when the state holds no proposal or its output is the
 * value the parent holds.
 */
export function proposedValue(state: PhoneEditorState): string | null {
  return proposalOutput(state[OPEN]());
}

/**
 * The notice the latest change to the controlled country proposed, and the output `onChange`
 * hears for it in `state`. A new `countryCode` proposes one, as does a `countries` or `metadata`
 * change that resolves `countryCode` to another country, such as removing `NO` from `countries`
 * while `countryCode="NO"` stays. The change proposes the pick's output when it differs from the
 * value the parent holds, or the output of an uncontrolled number's proposal that the change
 * revealed. Later props that propose nothing carry the notice forward; an edit, paste, picker
 * pick or reset clears it, as do later props that change `value`.
 *
 * In a controlled field the output is the one the change proposed. In an uncontrolled field it is
 * the output `state` shows, or `null` when that output is the one the notice was compared with.
 * The two differ when the notice is still pending for `onChange` and later props, such as a new
 * `outputFormat`, changed the shown output, as behind a hidden Activity, which runs no effects.
 * The hook handles each notice once, keyed by `notice`, whether or not it calls `onChange`, so a
 * later state may return another output for a notice it already handled.
 *
 * @param state - The current state.
 * @returns The notice and its output in `state`, or `null` when `state` holds no notice.
 */
export function steeredNotice(state: PhoneEditorState): SteeredRead | null {
  const stored = state[OPEN]();
  const { steered, value } = stored;
  if (steered === null) return null;
  if (value !== undefined) return { notice: steered, output: steered.output };
  const shown = visibleSnapshot(stored).values.outputValue;
  return { notice: steered, output: shown === steered.previousOutput ? null : shown };
}

/**
 * The state as the country notices observe it: its version, the controlled code, the country it
 * shows, the country of a proposal waiting for the parent, and whether the field already showed
 * that proposal's number in its country when the proposal was made.
 *
 * @param state - The state to observe.
 * @returns The observation for `phone-country-notices`.
 */
export function observeCountry(state: PhoneEditorState): CountryObservation {
  const { version, countryCode, waiting } = state[OPEN]();
  const proposed = waiting?.proposal.country ?? null;
  const alreadyShown = waiting?.reading.alreadyShown ?? false;
  return { version, countryCode, shown: view(state).country, proposed, alreadyShown };
}
