"use client";

// The range picker's parts other than its Root: the label, description and merged error it wires
// to both ends, the two ends (each a Base UI Field of its own, with the adapter that reports the
// Field's validity to the Root), the separator and the range calendar. They read only the Root's
// private context (`date-range-picker-context.ts`).

import { Fragment, useCallback, useLayoutEffect, useRef } from "react";
import type { ReactElement, ReactNode } from "react";

import { Field as FieldPrimitive } from "@base-ui/react/field";
import { useFieldRootContext } from "@base-ui/react/internals/field-root-context";
import { useFormContext } from "@base-ui/react/internals/form-context";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";

import { datePickerVariants } from "@elmeragroup/fuse-core/components/date-picker/date-picker-variants";
import { datePickerStrings } from "@elmeragroup/fuse-core/components/date-picker/intl/index";
import { fieldVariants } from "@elmeragroup/fuse-core/components/field/field-variants";
import { fieldStrings } from "@elmeragroup/fuse-core/components/field/intl/index";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { useLocalizedStrings } from "../../hooks/use-localized-strings";
import { definedProps } from "../../internal/defined-props";
import { isRenderableNode } from "../../internal/is-renderable-node";
import { CalendarViewFollowContext } from "../calendar/use-view-follows-value";
import { stateClassName } from "../date-picker/picker-class-name";
import { PickerDateInput } from "../date-picker/picker-input";
import type { PickerInputPartProps, PickerOwnedCalendarProp } from "../date-picker/picker-root";
import { DefaultCalendarChildren, NO_STATE, usePickerShellContext } from "../date-picker/picker-shell";
import { PickerTimeInput } from "../date-picker/picker-time-input";
import { firstFailedConstraint } from "../field/constraint-message";
import { RangeCalendarRoot } from "../range-calendar/range-calendar";
import type { RangeCalendarRootProps } from "../range-calendar/range-calendar";
import { NO_MESSAGES, VALUE_MISSING, useRangeRootContext } from "./date-range-picker-context";
import type {
  DateRangePickerRootContextValue,
  Endpoint,
  EndpointMessages,
} from "./date-range-picker-context";

const styles = datePickerVariants({ range: true });
const fieldSlots = fieldVariants();

type LabelElementProps = useRender.ComponentProps<"span">;

/** Props for `DateRangePicker.Label`: a `span`'s props plus Base UI's `render`. */
export type DateRangePickerLabelProps = LabelElementProps & {
  /**
   * The label text. It names the group, both inputs' segments, such as "month, Start Date, Period",
   * the trigger and the popup. Pressing the label focuses the first segment.
   */
  children?: LabelElementProps["children"];
  /**
   * The label's own id. The names point at a span inside the label once the label mounts, so an
   * `id` here, or on the `render` element, keeps them whole.
   */
  id?: LabelElementProps["id"];
};

/** The picker's visible label. Its text sits in a span whose id the Root owns. */
export function DateRangePickerLabel({
  className,
  render,
  children,
  ...props
}: DateRangePickerLabelProps): ReactElement {
  const root = useRangeRootContext("DateRangePicker.Label");
  const { focusFirstSegment } = usePickerShellContext("DateRangePicker.Label");
  const { registerPart } = root;
  useLayoutEffect(() => registerPart("label"), [registerPart]);
  return useRender({
    defaultTagName: "span",
    render,
    props: {
      "data-slot": "field-label",
      ...mergeProps<"span">(
        {
          className: stateClassName(className, NO_STATE, fieldSlots.label()),
          children: <span id={root.labelId}>{children}</span>,
          onClick: focusFirstSegment,
        },
        definedProps(props)
      ),
    },
  });
}

type DescriptionElementProps = useRender.ComponentProps<"div">;

/** Props for `DateRangePicker.Description`: a `div`'s props plus Base UI's `render`. */
export type DateRangePickerDescriptionProps = DescriptionElementProps & {
  /** Supporting copy, which describes the group and both inputs. */
  children?: DescriptionElementProps["children"];
};

/**
 * Supporting copy, which describes the group and both inputs. Its text sits in a span whose id the
 * Root owns, as the label's.
 */
export function DateRangePickerDescription({
  className,
  render,
  children,
  ...props
}: DateRangePickerDescriptionProps): ReactElement {
  const root = useRangeRootContext("DateRangePicker.Description");
  const { registerPart } = root;
  useLayoutEffect(() => registerPart("description"), [registerPart]);
  return useRender({
    defaultTagName: "div",
    render,
    props: {
      "data-slot": "field-description",
      ...mergeProps<"div">(
        {
          className: stateClassName(className, NO_STATE, fieldSlots.description()),
          children: <span id={root.descriptionId}>{children}</span>,
        },
        definedProps(props)
      ),
    },
  });
}

type ErrorElementProps = useRender.ComponentProps<"div">;

/** Props for `DateRangePicker.Error`: a `div`'s props plus Base UI's `render`. */
export type DateRangePickerErrorProps = ErrorElementProps & {
  /**
   * Replaces the merged messages, once each: each end's own message, for a missing, incomplete, out
   * of bounds or unavailable end or an end before its start, and the errors a `Form` holds under
   * `startName` and `endName`. A missing end shows the Root's `requiredMessage`, or Fuse's message
   * in the `LocaleProvider` locale. An error a `Form` holds under that end's name shows in its
   * place. `null`, `false` and `""` keep the merged messages. The error renders nothing while the
   * picker is valid, and while it renders its text describes the group and both inputs.
   */
  children?: ErrorElementProps["children"];
};

/**
 * The merged error of both ends, while the picker is invalid. Its text sits in a span whose id the
 * Root owns.
 */
export function DateRangePickerError({
  className,
  render,
  children,
  ...props
}: DateRangePickerErrorProps): ReactElement | null {
  const root = useRangeRootContext("DateRangePicker.Error");
  const strings = useLocalizedStrings(fieldStrings);
  const own = isRenderableNode(children) ? children : null;
  // Each end's marker resolves to its words first, so a `Form` error under the other end's name
  // that says the same sentence shows once. Each message keeps a key that follows it, so a rich
  // `requiredMessage`, and focus in it, stays mounted while another message shows before it.
  const words = (messages: EndpointMessages): readonly (readonly [ReactNode, string])[] => {
    if (messages !== VALUE_MISSING) {
      return messages.map((message) => [message, `text:${message}`]);
    }
    if (isRenderableNode(root.requiredMessage)) {
      return [[root.requiredMessage, "required-message"]];
    }
    const missing = strings.format("valueMissing");
    return [[missing, `text:${missing}`]];
  };
  const merged = [...new Map([...words(root.messages.start), ...words(root.messages.end)])];
  const content =
    own ??
    (merged.length > 0
      ? merged.map(([message, key], index) => (
          <Fragment key={key}>
            {index > 0 ? " " : null}
            {message}
          </Fragment>
        ))
      : null);
  const shown = root.invalid && content !== null;
  const { registerPart } = root;
  // The Root tracks mounted parts through registration. The Error registers only while shown.
  useLayoutEffect(() => (shown ? registerPart("error") : undefined), [shown, registerPart]);
  const element = useRender({
    defaultTagName: "div",
    render,
    enabled: shown,
    props: {
      "data-slot": "field-error",
      ...mergeProps<"div">(
        {
          role: "alert",
          className: stateClassName(className, NO_STATE, fieldSlots.error()),
          children: <span id={root.errorId}>{content}</span>,
        },
        definedProps(props)
      ),
    },
  });
  return shown ? element : null;
}

/** Props for an end's input: `DateInput.Root`'s presentation props. */
export type DateRangePickerInputProps = PickerInputPartProps;

/** Reads its Field's messages and the Form's errors under its name, and reports them to the Root. */
function EndpointMessagesReport({
  endpoint,
  report,
  otherEnd,
  reversed,
  generation,
}: {
  readonly endpoint: Endpoint;
  readonly report: DateRangePickerRootContextValue["reportMessages"];
  /** The other end's value as ISO text. This end's validity depends on it, since a range can reverse. */
  readonly otherEnd: string;
  /** Whether this end comes before its start. */
  readonly reversed: boolean;
  /** The Root's form-reset generation. */
  readonly generation: number;
}): null {
  const field = useFieldRootContext();
  // This end's validity follows the other end too: an end the other end's move reverses validates
  // and shows its error, and a shown error validates again when the other end moves, as when its
  // own value changes.
  const { validation } = field;
  const shownInvalid = field.state.valid === false;
  const committedValue = field.validityData.value;
  const lastOtherEnd = useRef(otherEnd);
  // A native form reset puts both ends back in the task that bumps the generation. Its move of the
  // other end validates nothing, as the reset's own change of this end's value validates nothing;
  // see `date-input-field.ts`. The commit that renders a new generation takes the other end as it
  // finds it.
  const handledGeneration = useRef(generation);
  useLayoutEffect(() => {
    const resetting = handledGeneration.current !== generation;
    handledGeneration.current = generation;
    if (lastOtherEnd.current === otherEnd) {
      return;
    }
    lastOtherEnd.current = otherEnd;
    if (!resetting && (shownInvalid || reversed)) {
      void validation.commit(committedValue);
    }
  }, [generation, otherEnd, shownInvalid, reversed, validation, committedValue]);
  const { errors } = useFormContext();
  const name = field.name;
  const formError = name !== undefined && Object.hasOwn(errors, name) ? errors[name] : undefined;
  const formMessages = formError === undefined ? [] : Array.isArray(formError) ? formError : [formError];
  const messages = formMessages.length > 0 ? formMessages : fieldMessages(field);
  // The Root keeps its report while a new array holds the same messages.
  useLayoutEffect(() => {
    report(endpoint, messages);
  }, [report, endpoint, messages]);
  useLayoutEffect(() => () => report(endpoint, NO_MESSAGES), [report, endpoint]);
  return null;
}

/**
 * An end's own messages while its Field is invalid. An empty required end is the hidden input's
 * lone `valueMissing`, whose browser message is in the browser's language, so the end reports it
 * for the Error to word, as `Field.Error` words it.
 */
function fieldMessages(field: ReturnType<typeof useFieldRootContext>): EndpointMessages {
  const { state, errors } = field.validityData;
  if (field.state.valid !== false) return NO_MESSAGES;
  if (!state.customError && firstFailedConstraint(state) === "valueMissing") return VALUE_MISSING;
  return errors;
}

function DateRangePickerEndpoint({
  endpoint,
  ...props
}: DateRangePickerInputProps & { readonly endpoint: Endpoint }): ReactElement {
  const root = useRangeRootContext(
    endpoint === "start" ? "DateRangePicker.StartInput" : "DateRangePicker.EndInput"
  );
  const strings = useLocalizedStrings(datePickerStrings);
  const reversedMessage = strings.format("rangeReversed");
  const reversed = endpoint === "end" && root.reversed;
  const name = root.names[endpoint];
  const { reportMessages, reportInputInvalid } = root;
  const reportInvalid = useCallback(
    (invalid: boolean) => reportInputInvalid(endpoint, invalid),
    [reportInputInvalid, endpoint]
  );
  return (
    <FieldPrimitive.Root
      className="contents"
      {...definedProps({ name })}
      invalid={root.invalidProp}
      disabled={root.inputSettings.disabled}
      // The end before the start is the end's error, as React Aria reports it.
      validate={() => (reversed ? reversedMessage : null)}>
      <EndpointMessagesReport
        endpoint={endpoint}
        report={reportMessages}
        otherEnd={root.ends[endpoint === "start" ? "end" : "start"]?.toString() ?? ""}
        reversed={reversed}
        generation={root.generation}
      />
      <PickerDateInput
        aria-label={strings.format(endpoint === "start" ? "startDate" : "endDate")}
        {...definedProps({
          // The label, or the picker's `aria-label` through a hidden span: "month, Start Date, Period".
          "aria-labelledby": root.endpointLabelledBy,
          "aria-describedby": root.describedBy,
        })}
        {...definedProps(props)}
        onInvalidChange={reportInvalid}
        value={root.ends[endpoint]}
        onValueChange={(value, details) => root.inputChange(endpoint, value, details)}
        {...root.inputSettings}
        invalid={root.invalidProp || reversed}
      />
    </FieldPrimitive.Root>
  );
}

/**
 * The start's segments, a `DateInput.Root` in a Base UI Field of its own under `startName`, named
 * "Start Date" and the picker's label.
 */
export function DateRangePickerStartInput(props: DateRangePickerInputProps): ReactElement {
  return <DateRangePickerEndpoint endpoint="start" {...props} />;
}

/** The end's segments, in a Field of their own under `endName`, named "End Date" and the label. */
export function DateRangePickerEndInput(props: DateRangePickerInputProps): ReactElement {
  return <DateRangePickerEndpoint endpoint="end" {...props} />;
}

/** Props for an end's time input: `DateInput.Root`'s presentation props. */
export type DateRangePickerTimeInputProps = PickerInputPartProps;

function DateRangePickerTimeInput({
  endpoint,
  ...props
}: DateRangePickerTimeInputProps & { readonly endpoint: Endpoint }): ReactElement | null {
  const root = useRangeRootContext(
    endpoint === "start" ? "DateRangePicker.StartTimeInput" : "DateRangePicker.EndTimeInput"
  );
  return (
    <PickerTimeInput
      {...props}
      binding={root.timeBindings[endpoint]}
      settings={root.timeSettings}
      label={endpoint === "start" ? "startTime" : "endTime"}
    />
  );
}

/**
 * The start's time, edited in the popup under the calendar, as `DatePicker.TimeInput` edits the
 * single picker's: a time-only `DateInput.Root` named "Start time", rendered only while the range has
 * a time to show. A time typed for an end of a whole range changes that end's time. In an empty
 * picker it waits for the end's day, and a range picked in the calendar with
 * `shouldCloseOnSelect={false}` commits once both ends have a time, or when the popup closes, each
 * end without a typed time at midnight. It is a Field of its own and submits nothing.
 */
export function DateRangePickerStartTimeInput(props: DateRangePickerTimeInputProps): ReactElement | null {
  return <DateRangePickerTimeInput endpoint="start" {...props} />;
}

/** The end's time in the popup, named "End time", as `StartTimeInput` is the start's. */
export function DateRangePickerEndTimeInput(props: DateRangePickerTimeInputProps): ReactElement | null {
  return <DateRangePickerTimeInput endpoint="end" {...props} />;
}

/** Props for `DateRangePicker.Separator`: a `span`'s props plus Base UI's `render`. */
export type DateRangePickerSeparatorProps = useRender.ComponentProps<"span">;

/**
 * The en dash between the inputs, with `aria-hidden`, because the segments already say "Start Date"
 * and "End Date".
 */
export function DateRangePickerSeparator({
  className,
  render,
  ...props
}: DateRangePickerSeparatorProps): ReactElement {
  return useRender({
    defaultTagName: "span",
    render,
    props: {
      "data-slot": "date-range-picker-separator",
      ...mergeProps<"span">(
        {
          "aria-hidden": true,
          className: stateClassName(className, NO_STATE, styles.separator()),
          children: "–",
        },
        definedProps(props)
      ),
    },
  });
}

/**
 * `DateRangePicker.Calendar` takes `RangeCalendar.Root`'s presentation props, and
 * `commitBehavior`; the range, bounds and calendar options come from the Root.
 */
export type DateRangePickerCalendarProps = Omit<
  RangeCalendarRootProps,
  PickerOwnedCalendarProp | "children"
> & {
  /** Extra classes, merged after the picker's own. */
  className?: string;
  /**
   * `RangeCalendar`'s parts, composed as in `RangeCalendar.Root`. Defaults to the month buttons,
   * the visible months' heading and the months.
   */
  children?: RangeCalendarRootProps["children"];
};

/**
 * The picker's calendar, a `RangeCalendar.Root` on the range's days. A completed range reports its
 * reason and, pressed or chosen by key, closes the popup. Escape on a half-picked range drops it and
 * keeps the popup open. With a preset pane, focus leaving the calendar drops a half-picked range, as
 * `commitBehavior` `"reset"` does; without one it completes it, as `"select"` does. Without children
 * it renders the month buttons, the heading and the months.
 */
export function DateRangePickerCalendar({
  className,
  children,
  commitBehavior,
  ...props
}: DateRangePickerCalendarProps): ReactElement {
  const root = useRangeRootContext("DateRangePicker.Calendar");
  return (
    <CalendarViewFollowContext value={root.viewFollow}>
      <RangeCalendarRoot
        {...definedProps(props)}
        commitBehavior={commitBehavior ?? (root.hasPresets ? "reset" : "select")}
        value={root.calendarRange}
        onValueChange={root.selectRange}
        {...root.calendarSettings}
        className={cn(styles.calendar(), className)}>
        {children ?? <DefaultCalendarChildren />}
      </RangeCalendarRoot>
    </CalendarViewFollowContext>
  );
}

/**
 * `DateRangePickerField`'s popup column: the calendar, and both ends' time inputs side by side under
 * it while the range has a time. A date-only range's popup holds the calendar alone, with no column
 * around it. Private to the composite: a composition places the time input parts itself.
 */
export function DateRangePickerFieldCalendar({
  shouldForceLeadingZeros,
}: {
  readonly shouldForceLeadingZeros: boolean;
}): ReactElement {
  const root = useRangeRootContext("DateRangePickerField");
  if (root.timeSettings === null) {
    return <DateRangePickerCalendar />;
  }
  return (
    <div className={styles.timeColumn()}>
      <DateRangePickerCalendar />
      <div className={styles.timeInputs()}>
        <DateRangePickerStartTimeInput shouldForceLeadingZeros={shouldForceLeadingZeros} />
        <DateRangePickerEndTimeInput shouldForceLeadingZeros={shouldForceLeadingZeros} />
      </div>
    </div>
  );
}
