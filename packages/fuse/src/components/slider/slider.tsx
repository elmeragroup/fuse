"use client";

import { useCallback, useRef } from "react";
import type { ComponentProps, ReactElement, ReactNode } from "react";

import { Slider as SliderPrimitive } from "@base-ui/react/slider";

import { fieldFrameVariants } from "@elmeragroup/fuse-core/components/field/field-frame-variants";
import { sliderStrings } from "@elmeragroup/fuse-core/components/slider/intl/index";
import { sliderVariants } from "@elmeragroup/fuse-core/components/slider/slider-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { useLocalizedStrings } from "../../hooks/use-localized-strings";
import { useResetRemount } from "../../hooks/use-reset-remount";
import { definedProps } from "../../internal/defined-props";
import { useLocale } from "../../intl/locale-context";
import type { SkeletonPart } from "../../theme/tokens/skeleton-roles";
import { FieldLabel } from "../field/field";
import { FieldFrame } from "../field/field-frame";

/**
 * The shape of a slider's value: a single number, or one number per thumb for a range. A range
 * holds at least two numbers, since Base UI treats a one-number array as a single value.
 */
export type SliderValue = number | readonly [number, number, ...number[]];

/**
 * What `onChange` reports: a number for a single value, and for a range the value's own array
 * shape with each element widened to `number`, since moving a thumb changes it. A
 * `readonly [20, 80]` range reports `readonly [number, number]`.
 */
type ReportedValue<Value extends SliderValue> = Value extends number
  ? number
  : { [K in keyof Value]: number };

export type SliderProps<Value extends SliderValue = number> = {
  /** The visible label, rendered as `Field.Label`. It names the thumb of a single-value slider. */
  label?: string;
  /** Supporting text, rendered as `Field.Description`. */
  description?: string;
  /**
   * The error text, rendered as `Field.Error` when truthy. While it is falsy, the field shows
   * its own validation error instead.
   */
  errorMessage?: ReactNode;
  /** Whether the field is invalid, so the thumb shows the invalid face. */
  isInvalid?: boolean;
  /** Whether the slider is disabled, so the thumb shows the disabled face. */
  isDisabled?: boolean;
  /**
   * The value, for a controlled slider. `Value` is a `number`, or an array of at least two
   * numbers, one per thumb, for a range. A one-number array from untyped code is read as that
   * number, so `onChange` reports a number. `undefined`, passed or omitted, makes the slider
   * uncontrolled, as with React's own inputs. A slider suits known bounds where a rough position
   * is enough. For an exact number, give a NumberField the same value beside it.
   */
  value?: Value;
  /**
   * The value on mount, for an uncontrolled slider. An array of two or more numbers renders one
   * thumb per entry, and a one-number array is read as that number. The slider reads it on
   * mount and again on a native form reset, as React reads its own inputs' defaults.
   */
  defaultValue?: Value;
  /**
   * Called with the new value on every change while a thumb moves. A range reports an array of
   * the same length as `value`. A native form reset does not call it.
   */
  onChange?: (value: ReportedValue<Value>) => void;
  /**
   * Called with the final value when the user finishes a change. It fires once when a thumb
   * drag or a track press ends, if the press moved the value at any point, even when the value
   * ends where it started. It also fires on each key press that changes the value. A range
   * reports the same shape as `onChange`. It does not fire while a thumb drags, or for a press
   * that never moved the value. Save or fetch from here rather than from `onChange`.
   */
  onValueCommitted?: (value: ReportedValue<Value>) => void;
  /** The lowest value. */
  minValue?: number;
  /** The highest value. */
  maxValue?: number;
  /** The step for the arrow keys and the snap grid, counted from `minValue`. */
  step?: number;
  /** The step for PageUp, PageDown and Shift with an arrow key. */
  largeStep?: number;
  /**
   * The slider's axis. A vertical slider fills its parent's height below the label row, so give
   * the parent a height. Its control keeps at least 160px.
   */
  orientation?: "horizontal" | "vertical";
  /**
   * Number format options for the value `showValue` shows and the value a screen reader
   * announces for each thumb. The locale comes from the provider.
   */
  formatOptions?: Intl.NumberFormatOptions;
  /**
   * Whether the label row shows the formatted value at its end. A range joins its values with an
   * en dash.
   */
  showValue?: boolean;
  /**
   * Accessible names of a range's thumbs, by index. Defaults to the locale dictionary's
   * minimum and maximum, joined to `label` or `aria-label`. A single thumb takes its name
   * from `label` or `aria-label` instead.
   */
  thumbLabels?: readonly string[];
  /** The form field name the value submits under. */
  name?: string;
  /** Extra classes for the field's root. */
  className?: string;
  /** The accessible name for a slider with no `label`. A range joins it to each thumb's name. */
  "aria-label"?: string;
};

/** FieldFrame's own slots: the label row, and the 4px stack between the label and the control. */
const frameSlots = fieldFrameVariants();

/**
 * Unwraps a one-number array to its number, so an untyped caller that passes `[50]` gets a
 * single-value slider whose `onChange` reports a number, as `value` documents.
 */
function asSliderValue<Value extends SliderValue>(input: Value | undefined): Value | undefined {
  // SAFETY: a one-number array only reaches here from untyped code, and the single value it
  // holds is the shape base-ui's pointer path already reports for it.
  return Array.isArray(input) && input.length === 1 ? (input[0] as Value) : input;
}

/**
 * Base UI nests the thumb's range input itself and takes no props for it beyond a ref, so the
 * ref marks it as the control the within-target focus ring on the thumb reads.
 */
function markFocusRingControl(input: HTMLInputElement | null): void {
  input?.setAttribute("data-focus-ring-control", "");
}

type SliderThumbProps = Omit<ComponentProps<typeof SliderPrimitive.Thumb>, "index" | "inputRef"> & {
  readonly index: number;
  readonly thumbCount: number;
  /** Called as the thumb's range input attaches and detaches. */
  readonly onInputAttach: (index: number, thumbCount: number, input: HTMLInputElement | null) => void;
};

/**
 * One thumb. Its input ref keeps its identity while the value moves, so React attaches the
 * range input once instead of on every pointer move, and the focus-ring mark is written once.
 */
function SliderThumb({ index, thumbCount, onInputAttach, ...props }: SliderThumbProps): ReactElement {
  const inputRef = useCallback(
    (input: HTMLInputElement | null) => {
      onInputAttach(index, thumbCount, input);
    },
    [index, thumbCount, onInputAttach]
  );
  return <SliderPrimitive.Thumb index={index} inputRef={inputRef} {...definedProps(props)} />;
}

/**
 * A labeled slider for a single value or a range, built on Field and Base UI's slider. Base UI
 * owns the value and the pointer and keyboard handling, and the range thumbs read their default
 * names from the locale dictionary.
 */
export function Slider<Value extends SliderValue = number>({
  label,
  description,
  errorMessage,
  isInvalid = false,
  isDisabled = false,
  value,
  defaultValue,
  onChange,
  onValueCommitted,
  minValue = 0,
  maxValue = 100,
  step = 1,
  largeStep = 10,
  orientation = "horizontal",
  formatOptions,
  showValue = false,
  thumbLabels,
  name,
  className,
  "aria-label": ariaLabel,
}: SliderProps<Value>): ReactElement {
  const { locale } = useLocale();
  const strings = useLocalizedStrings(sliderStrings);
  const slots = sliderVariants({ orientation });
  // The reset hook follows the range input of the thumb that last took focus, so a reset
  // that remounts the root hands focus back to the same thumb.
  const thumbInputs = useRef<(HTMLInputElement | null)[]>([]);
  const focusedThumb = useRef(0);
  const resetTarget = useRef<HTMLInputElement | null>(null);
  // base-ui does not observe native form reset; the hook remounts the primitive instead.
  const reset = useResetRemount(resetTarget, value === undefined);
  const attachThumbInput = useCallback(
    (index: number, thumbCount: number, input: HTMLInputElement | null) => {
      markFocusRingControl(input);
      thumbInputs.current[index] = input;
      // A remount onto fewer thumbs hands focus to the last one left, so its input attaches as
      // the reset target before the hook restores focus.
      focusedThumb.current = Math.min(focusedThumb.current, thumbCount - 1);
      if (index === focusedThumb.current) {
        resetTarget.current = input;
      }
    },
    []
  );
  const thumbName = (index: number, thumbCount: number): string | undefined => {
    if (thumbCount === 1) {
      return ariaLabel;
    }
    const vars = { name: label ?? ariaLabel ?? "", position: index + 1 };
    const key = index === 0 ? "rangeStart" : index === thumbCount - 1 ? "rangeEnd" : "rangeThumb";
    return thumbLabels?.[index] ?? strings.format(key, vars);
  };

  return (
    <FieldFrame
      className={cn(slots.frame(), className)}
      invalid={isInvalid}
      disabled={isDisabled}
      description={description}
      errorMessage={errorMessage}>
      <SliderPrimitive.Root<Value>
        key={reset.key}
        data-slot="slider"
        orientation={orientation}
        locale={locale}
        disabled={isDisabled}
        // SAFETY: base-ui reports the value in the shape it was given, and the reported type
        // only widens that shape's elements to `number`.
        onValueChange={(next) => onChange?.(next as ReportedValue<Value>)}
        // SAFETY: base-ui commits the same shape it reports to `onValueChange`.
        onValueCommitted={(next) => onValueCommitted?.(next as ReportedValue<Value>)}
        className={cn(frameSlots.content(), slots.root())}
        {...definedProps({
          value: asSliderValue(value),
          defaultValue: asSliderValue(defaultValue),
          min: minValue,
          max: maxValue,
          step,
          largeStep,
          format: formatOptions,
          name,
        })}
        data-skeleton-part={"slider" satisfies SkeletonPart}>
        {/* The label sits inside Slider.Root so the value beside it can read the slider's state;
            Field.Root above still owns the label id that names a single thumb. */}
        {label || showValue ? (
          <div className={cn(frameSlots.labelRow(), "gap-2")}>
            {label ? <FieldLabel>{label}</FieldLabel> : null}
            {showValue ? (
              <SliderPrimitive.Value
                data-slot="slider-value"
                // Beside a label, the value grows from a zero basis and ends at the row's end, so
                // it wraps before the label does, and the row's gap keeps the two apart. Its
                // minimum of 6rem, or half the row when that is less, makes a long label wrap
                // before the value drops to a glyph per line. It breaks anywhere, since a formatted
                // amount joins its groups with no-break spaces and would otherwise hold its whole
                // width. Alone, it keeps the row's start.
                className={cn(
                  slots.value(),
                  "wrap-anywhere",
                  label && "min-w-[min(6rem,50%)] flex-1 text-end"
                )}
              />
            ) : null}
          </div>
        ) : null}
        <SliderPrimitive.Control
          data-slot="slider-control"
          data-slider-control=""
          className={slots.control()}
          // The thumbs follow base-ui's live values, not the latest `defaultValue`: an
          // uncontrolled slider keeps the value it mounted with.
          render={(controlProps, state) => (
            <div {...controlProps}>
              <SliderPrimitive.Track data-slot="slider-track" className={slots.track()}>
                <SliderPrimitive.Indicator data-slot="slider-indicator" className={slots.indicator()} />
              </SliderPrimitive.Track>
              {state.values.map((_, index) => (
                <SliderThumb
                  key={index}
                  index={index}
                  thumbCount={state.values.length}
                  onInputAttach={attachThumbInput}
                  data-slot="slider-thumb"
                  // The thumb's name carries its position, so the value text is the formatted
                  // value alone, not base-ui's English "start range" suffix.
                  getAriaValueText={(formattedValue) => formattedValue}
                  onFocus={() => {
                    focusedThumb.current = index;
                    resetTarget.current = thumbInputs.current[index] ?? null;
                  }}
                  className={slots.thumb()}
                  {...definedProps({ "aria-label": thumbName(index, state.values.length) })}
                />
              ))}
            </div>
          )}
        />
      </SliderPrimitive.Root>
    </FieldFrame>
  );
}

Slider.displayName = "Slider";
