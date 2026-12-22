"use client";

import { useId, useLayoutEffect, useMemo, useRef } from "react";
import type { ComponentProps, FocusEvent, KeyboardEvent, PointerEvent, ReactElement } from "react";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";

import { dateInputVariants } from "@elmeragroup/fuse-core/components/date-field/date-input-variants";
import { hasFocus } from "@elmeragroup/fuse-core/dom/active-element";
import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { useHydrated } from "../../hooks/use-client-mount";
import { definedProps } from "../../internal/defined-props";
import { fromHourCycle, segmentLimits } from "./date-draft";
import { hourName, monthName } from "./date-field-format";
import { useDateInputRootContext } from "./date-input-context";
import type { DateInputRootContextValue } from "./date-input-context";
import { SEGMENT_ATTRIBUTE } from "./date-input-focus";
import { useSegmentInput } from "./date-input-segment-dom";
import type {
  DateInputEditableSegmentData,
  DateInputFocusableSegmentData,
  DateInputSegmentProps,
  DateInputSegmentState,
  DateInputSegmentType,
} from "./date-input-types";

const SEGMENT_STATE_ATTRIBUTES = {
  type: (value: DateInputSegmentType) => ({ "data-type": value }),
  invalid: (value: boolean) => (value ? { "data-invalid": "true" } : null),
};

/**
 * Marks a segment that is not a literal, so the date box around it rings while the segment is
 * focus-visible. The `date-segment` value keeps other marked controls inside the box from ringing it.
 */
const FOCUS_RING_CONTROL = { "data-focus-ring-control": "date-segment" } as const;

/** Marks a segment that is not a literal for the Root's focus lookups; see `SEGMENT_ATTRIBUTE`. */
const SEGMENT_MARKER = { [SEGMENT_ATTRIBUTE]: "" } as const;

/**
 * One segment of a `DateInput.Root`. An editable one is a `spinbutton`, or a `textbox` on iOS,
 * whose VoiceOver cannot focus a spinbutton. Its unit and the field's label name it, its number is
 * its value, and its value text says the month's name or the hour. It edits through the
 * keyboard: digits fill it and move on, the arrows step it, Page Up and Page Down by a page, Home
 * and End to its ends, Backspace and Delete clear a digit. A literal is hidden from assistive
 * technology.
 */
export function DateInputSegment({
  segment,
  className,
  render,
  ref,
  ...props
}: DateInputSegmentProps): ReactElement {
  const root = useDateInputRootContext();
  const { actions } = root;
  const generatedId = useId();
  const id = props.id ?? generatedId;
  const isZone = segment.type === "timeZoneName";
  const isLiteral = segment.type === "literal";
  const editable = segment.isEditable && !root.disabled && !root.readOnly;
  // An edit before hydration would change the server's text with no listener to prevent it, and React
  // would then discard the tree for the mismatch, with what the user typed in its other inputs. The
  // server therefore writes segments that take focus but no text.
  const contentEditable = useHydrated() && editable;

  const inputRef = useSegmentInput({
    editable,
    dayPeriod: segment.type === "dayPeriod",
    erase(event) {
      if (segment.isEditable && isHTMLElement(event.currentTarget)) {
        actions.erase(segment, event, event.currentTarget);
      }
    },
    type(text, event) {
      if (segment.isEditable && isHTMLElement(event.currentTarget)) {
        actions.type(segment.type, text, event, event.currentTarget);
      }
    },
  });

  // The element this segment renders, read when it unmounts: a focused segment that leaves hands
  // focus on before React removes it; see `focusAroundRemoved`. Only an unmount does: the cleanup
  // runs once, reading the Root's actions as they are then.
  const elementRef = useRef<HTMLElement>(null);
  const actionsRef = useRef(actions);
  useLayoutEffect(() => {
    actionsRef.current = actions;
  });
  useLayoutEffect(
    () => () => {
      const element = elementRef.current;
      if (element !== null && hasFocus(element)) {
        actionsRef.current.segmentRemoved(element);
      }
    },
    []
  );

  // A segment focused before it became editable, such as before hydration, takes typing from here on.
  useLayoutEffect(() => {
    const element = elementRef.current;
    if (contentEditable && element !== null && hasFocus(element)) {
      collapseSelection(element);
    }
  }, [contentEditable]);

  const state = useMemo(
    (): DateInputSegmentState => ({
      type: segment.type,
      placeholder: segment.isPlaceholder,
      disabled: root.disabled,
      readonly: root.readOnly || isZone,
      invalid: root.invalid,
    }),
    [segment.type, segment.isPlaceholder, root.disabled, root.readOnly, root.invalid, isZone]
  );

  const own: ComponentProps<"span"> = isLiteral
    ? { "aria-hidden": true, suppressHydrationWarning: true }
    : {
        ...segmentAttributes(root, segment, id, editable),
        contentEditable,
        ...FOCUS_RING_CONTROL,
        onKeyDown(event: KeyboardEvent<HTMLElement>) {
          actions.keyDown(segment, event);
        },
        onFocus(event: FocusEvent<HTMLElement>) {
          actions.segmentFocused();
          collapseSelection(event.currentTarget);
        },
      };

  return useRender({
    defaultTagName: "span",
    render,
    ref: isLiteral ? ref : ref === undefined ? [inputRef, elementRef] : [inputRef, elementRef, ref],
    state,
    stateAttributesMapping: SEGMENT_STATE_ATTRIBUTES,
    props: {
      "data-slot": "date-input-segment",
      ...mergeProps<"span">(
        {
          ...own,
          className: cn(
            dateInputVariants({ segmentKind: isLiteral ? "literal" : "focusable" }).segment(),
            className
          ),
          children: segment.text,
        },
        // `undefined` from a consumer must not erase the segment's own id, name or description.
        definedProps(props)
      ),
      // The marker goes after the consumer's props, so none of them erases or replaces it. A `render`
      // element's own `data-date-segment` overrides it, and a `render` function that does not spread
      // its props drops it, as it drops the segment's `tabIndex` and handlers.
      ...(isLiteral ? undefined : SEGMENT_MARKER),
    },
  });
}

/** Collapses the selection into a focused segment, or Chrome fires no input events into it. */
function collapseSelection(segment: HTMLElement): void {
  segment.ownerDocument.getSelection()?.collapse(segment);
}

/** A focusable segment's attributes: a unit, or the zone's name, which is a read-only textbox. */
function segmentAttributes(
  root: DateInputRootContextValue,
  segment: DateInputFocusableSegmentData,
  id: string,
  editable: boolean
): ComponentProps<"span"> {
  const isZone = segment.type === "timeZoneName";
  const name = root.segmentName(segment.type);
  // The label follows React Aria: the unit, the field's aria-label, then the labeling element after
  // this one's id.
  const label = `${name}${root.ariaLabel === undefined ? "" : `, ${root.ariaLabel}`}${root.ariaLabelledBy === undefined ? "" : ", "}`;
  const attributes: ComponentProps<"span"> = {
    id,
    role: root.ios || isZone ? "textbox" : "spinbutton",
    "aria-label": label,
    "aria-labelledby": root.ariaLabelledBy === undefined ? undefined : `${id} ${root.ariaLabelledBy}`,
    "aria-describedby":
      segment.index === root.firstEditableIndex || root.invalid ? root.describedBy : undefined,
    "aria-invalid": root.invalid || undefined,
    "aria-readonly": root.readOnly || isZone || undefined,
    "aria-disabled": root.disabled || undefined,
    "aria-required": (root.required && !isZone) || undefined,
    tabIndex: root.disabled ? undefined : 0,
    suppressContentEditableWarning: editable,
    spellCheck: editable ? "false" : undefined,
    autoCorrect: editable ? "off" : undefined,
    autoCapitalize: editable ? "off" : undefined,
    enterKeyHint: editable ? "next" : undefined,
    inputMode: editable && segment.type !== "dayPeriod" ? "numeric" : undefined,
    onPointerDown(event: PointerEvent<HTMLSpanElement>) {
      // A press on a segment focuses it natively; the Root's press handling is for the box.
      event.stopPropagation();
    },
  };
  if (root.ios || !segment.isEditable) {
    return attributes;
  }
  return { ...attributes, ...spinAttributes(root, segment) };
}

function spinAttributes(
  root: DateInputRootContextValue,
  segment: DateInputEditableSegmentData
): ComponentProps<"span"> {
  const { type } = segment;
  const limits = segmentLimits(type, root.hourCycle);
  const number = root.draft[type];
  let text = segment.isPlaceholder ? "" : segment.text;
  if (!segment.isPlaceholder && type === "month" && root.draft.month !== null) {
    const name = monthName(root.locale, root.draft.month);
    text = name === segment.text ? name : `${segment.text} – ${name}`;
  } else if (!segment.isPlaceholder && type === "hour" && root.draft.hour !== null) {
    const hour24 = fromHourCycle(root.draft.hour, root.draft.dayPeriod ?? 0, root.hourCycle);
    text = hourName(root.locale, hour24, root.hourCycle);
  }
  return {
    "aria-valuenow": number ?? undefined,
    "aria-valuemin": limits.min,
    "aria-valuemax": limits.max,
    "aria-valuetext": text === "" ? root.emptyText : text,
  };
}
