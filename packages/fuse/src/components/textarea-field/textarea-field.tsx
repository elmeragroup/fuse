"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { ComponentProps, ReactElement, ReactNode } from "react";

import { textareaFieldVariants } from "@elmeragroup/fuse-core/components/textarea-field/textarea-field-variants";
import { numberFormat } from "@elmeragroup/fuse-core/internal/intl-cache";

import { useFormReset } from "../../hooks/use-form-reset";
import { useMergedRefs } from "../../hooks/use-merged-refs";
import { useOptionalLocale } from "../../intl/locale-context";
import { FieldControl } from "../field/field";
import { FieldFrame } from "../field/field-frame";
import type { RequiredMessageProps } from "../field/required-message-props";
import { Textarea } from "../textarea/textarea";
import type { TextareaProps } from "../textarea/textarea";

const slots = textareaFieldVariants();

function Counter({ current, max }: { current: number; max: number }) {
  const numbers = numberFormat(useOptionalLocale()?.locale ?? "en-US");
  return (
    <span className={slots.counter()}>
      {numbers.format(current)}/{numbers.format(max)}
    </span>
  );
}

/** Props for {@link TextareaField}. */
export type TextareaFieldProps = RequiredMessageProps & {
  /** The visible label, rendered as `Field.Label`. Without it, name the field with `aria-label`. */
  label?: string;
  /** The textarea's accessible name when there is no `label`. */
  "aria-label"?: ComponentProps<"textarea">["aria-label"];
  /** Supporting text, rendered as `Field.Description`. */
  description?: string;
  /**
   * The error message, rendered as `Field.Error` while it is truthy. Pass `isInvalid` with it, so
   * the textarea is marked invalid too. Without it, the field shows its own error, such as the
   * message for a failed constraint. With a `LocaleProvider`, that message is Fuse's, in its
   * locale.
   */
  errorMessage?: ReactNode;
  /** The value, for a controlled field. */
  value?: string;
  /** The starting value of an uncontrolled field. A native form reset restores it and its count. */
  defaultValue?: string;
  /** Called with the textarea's text on every edit. */
  onChange?: (value: string) => void;
  /** The inner `<textarea>`'s `name`, which it submits under. */
  name?: ComponentProps<"textarea">["name"];
  /**
   * The inner `<textarea>`'s `rows` attribute. By default Fuse sizes the textarea to its content with
   * `field-sizing: content`, so `rows` does not set its height in a browser that supports
   * `field-sizing`.
   */
  rows?: ComponentProps<"textarea">["rows"];
  /** The inner `<textarea>`'s autofill hint, such as `"street-address"`. */
  autoComplete?: ComponentProps<"textarea">["autoComplete"];
  /**
   * The textarea's limit in UTF-16 code units, as in native `maxlength`. The label row ends with
   * a `current/max` counter, even for `0`. Both numbers use the nearest `LocaleProvider`'s locale
   * or `"en-US"` without a provider.
   */
  maxLength?: number;
  /** Whether the textarea is required, so the browser's constraint check blocks an empty submit. */
  isRequired?: boolean;
  /** Whether the field is marked invalid, with the invalid look. */
  isInvalid?: boolean;
  /** Whether the field and the textarea are disabled. */
  isDisabled?: boolean;
  /** Extra classes for the field's root. */
  className?: string;
  /** Extra classes for the inner `Textarea`. */
  textareaClassName?: string;
  /** The textarea's control size. `default` is the md control size, and `sm` the sm one. */
  size?: TextareaProps["size"];
} & Omit<
    ComponentProps<typeof Textarea>,
    | "value"
    | "defaultValue"
    | "onChange"
    | "name"
    | "rows"
    | "autoComplete"
    | "disabled"
    | "required"
    | "className"
    | "size"
    | "aria-label"
  >;

/**
 * A labeled multiline text field with an optional character counter. It is a client component,
 * because it counts an uncontrolled value and calls `onChange` with the text.
 */
export function TextareaField({
  label,
  description,
  errorMessage,
  requiredMessage,
  value,
  defaultValue,
  onChange,
  maxLength,
  isRequired = false,
  isInvalid = false,
  isDisabled = false,
  className,
  textareaClassName,
  size = "default",
  ref,
  ...props
}: TextareaFieldProps): ReactElement {
  const isControlled = value !== undefined;
  const [uncontrolledLength, setUncontrolledLength] = useState(() => (defaultValue ?? "").length);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mergedRef = useMergedRefs(ref, textareaRef);
  useFormReset(
    textareaRef,
    isControlled
      ? null
      : () => {
          setUncontrolledLength(textareaRef.current?.value.length ?? 0);
        }
  );
  // Text typed (or restored by the browser) before hydration stays in the DOM, but the count
  // starts from `defaultValue`. Read the DOM on mount and whenever the field becomes
  // uncontrolled; on a client mount, or a hydration without an early edit, the lengths are equal,
  // and setting the same length again bails out.
  useLayoutEffect(() => {
    if (isControlled) return;
    const length = textareaRef.current?.value.length;
    if (length !== undefined) {
      setUncontrolledLength(length);
    }
  }, [isControlled]);
  const currentLength = value === undefined ? uncontrolledLength : value.length;
  // SAFETY: Base UI types Field.Control's props for an <input>. It forwards every prop to
  // the rendered Textarea, so textarea-only attributes such as rows, cols and wrap, and
  // each handler's textarea event, reach the element their types describe.
  const controlProps = props as ComponentProps<typeof FieldControl>;

  function handleValueChange(next: string): void {
    if (!isControlled) {
      setUncontrolledLength(next.length);
    }
    onChange?.(next);
  }

  return (
    <FieldFrame
      invalid={isInvalid}
      disabled={isDisabled}
      label={label}
      className={className}
      classNames={{ labelRow: slots.labelRow() }}
      status={maxLength === undefined ? undefined : <Counter current={currentLength} max={maxLength} />}
      description={description}
      requiredMessage={requiredMessage}
      errorMessage={errorMessage}>
      {/* State goes on the part: render-element props would beat a disabled Field.Set. */}
      <FieldControl
        value={value}
        defaultValue={isControlled ? undefined : defaultValue}
        onValueChange={handleValueChange}
        maxLength={maxLength}
        required={isRequired}
        disabled={isDisabled}
        {...controlProps}
        render={<Textarea ref={mergedRef} size={size} className={textareaClassName} />}
      />
    </FieldFrame>
  );
}

TextareaField.displayName = "TextareaField";
