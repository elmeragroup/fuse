// The range Root's private contract with its parts: the context the parts read and the types and
// constants they share.

import { createContext, use } from "react";
import type { ReactNode } from "react";

import type { TemporalValue } from "../../temporal/temporal-value";
import type { CalendarViewFollow } from "../calendar/use-view-follows-value";
import type { DateInputValueChangeEventDetails } from "../date-field/date-input-change-details";
import type {
  PickerCalendarSettings,
  PickerInputSettings,
  PickerTimeSettings,
} from "../date-picker/picker-root";
import type { PickerTimeBinding } from "../date-picker/picker-time-input";
import type {
  RangeCalendarRootValueChangeEventDetails,
  RangeCalendarValue,
} from "../range-calendar/range-calendar";

/** The calendar gestures a held range comes from. */
export type RangeHeldReason = "day-press" | "keyboard" | "outside-press" | "focus-out";

/** A range's ends, either of which may be empty while the inputs hold half a range. */
export type Ends = { readonly start: TemporalValue | null; readonly end: TemporalValue | null };
/** One end of the range. */
export type Endpoint = keyof Ends;
/**
 * An empty required end. `DateRangePicker.Error` words it as the Root's `requiredMessage` or the
 * `field.*` dictionary's missing-value message.
 */
export const VALUE_MISSING = "valueMissing";

/** One end's shown messages: its Field's or the `Form` errors under its name, or an empty required end. */
export type EndpointMessages = readonly string[] | typeof VALUE_MISSING;

/**
 * Whether an end reports the messages it reported before.
 *
 * @param a - One report.
 * @param b - The other.
 * @returns Whether both are the marker, or both hold the same messages in order.
 */
export function sameMessages(a: EndpointMessages, b: EndpointMessages): boolean {
  if (a === VALUE_MISSING || b === VALUE_MISSING) {
    return a === b;
  }
  return a.length === b.length && a.every((message, index) => message === b[index]);
}

/** An end with no message. */
export const NO_MESSAGES: EndpointMessages = [];

/** A range with both ends empty. */
export const EMPTY_ENDS: Ends = { start: null, end: null };

/**
 * A range's key, which a held selection and the calendar's view belong to.
 *
 * @param ends - The ends.
 * @returns `start..end`, each end's ISO text or empty.
 */
export function rangeKey(ends: Ends): string {
  return `${ends.start?.toString() ?? ""}..${ends.end?.toString() ?? ""}`;
}

/** What the parts read from the Root. */
export type DateRangePickerRootContextValue = {
  readonly ends: Ends;
  readonly calendarRange: { readonly start: Temporal.PlainDate; readonly end: Temporal.PlainDate } | null;
  /** The form-reset generation, which each end uses to recognize the commit that renders a reset. */
  readonly generation: number;
  /** What the calendar's view follows; see `use-view-follows-value.ts`. */
  readonly viewFollow: CalendarViewFollow;
  readonly endpointLabelledBy: string | undefined;
  readonly inputSettings: PickerInputSettings;
  readonly calendarSettings: PickerCalendarSettings;
  /** What the time inputs forward, or `null` while the range has no time to show. */
  readonly timeSettings: PickerTimeSettings | null;
  /** What each end's popup time input shows, the day it forms a typed time on, and its change. */
  readonly timeBindings: Readonly<Record<Endpoint, PickerTimeBinding>>;
  readonly invalidProp: boolean;
  readonly invalid: boolean;
  readonly reversed: boolean;
  readonly names: { readonly start: string | undefined; readonly end: string | undefined };
  readonly labelId: string;
  readonly descriptionId: string;
  readonly errorId: string;
  /** Each end's messages, which `DateRangePicker.Error` words and merges. */
  readonly messages: Readonly<Record<Endpoint, EndpointMessages>>;
  /** The Root's `requiredMessage`. */
  readonly requiredMessage: ReactNode;
  readonly describedBy: string | undefined;
  readonly hasPresets: boolean;
  /**
   * Registers a part with the Root and returns its unregistration. The Label and Description
   * register on mount, and the Error while it shows.
   */
  readonly registerPart: (part: RangePart) => () => void;
  readonly inputChange: (
    endpoint: Endpoint,
    value: TemporalValue | null,
    details: DateInputValueChangeEventDetails
  ) => void;
  readonly selectRange: (
    range: RangeCalendarValue,
    details: RangeCalendarRootValueChangeEventDetails
  ) => void;
  readonly reportMessages: (endpoint: Endpoint, messages: EndpointMessages) => void;
  readonly reportInputInvalid: (endpoint: Endpoint, invalid: boolean) => void;
};

export const DateRangePickerRootContext = createContext<DateRangePickerRootContextValue | undefined>(
  undefined
);

/**
 * The enclosing range Root.
 *
 * @param part - The part asking, named in the error.
 * @returns The Root's context.
 * @throws Error naming the part outside `DateRangePicker.Root`, a composition defect.
 */
export function useRangeRootContext(part: string): DateRangePickerRootContextValue {
  const value = use(DateRangePickerRootContext);
  if (value === undefined) {
    throw new Error(`${part} must be rendered inside DateRangePicker.Root.`);
  }
  return value;
}

/** The parts whose presence the Root wires into names and descriptions. */
export type RangePart = "label" | "description" | "error";
