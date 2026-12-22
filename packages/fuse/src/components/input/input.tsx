"use client";

import { useEffect } from "react";
import type { ChangeEvent, ComponentProps, ReactElement } from "react";

import { Input as InputPrimitive } from "@base-ui/react/input";

import { inputVariants } from "@elmeragroup/fuse-core/components/input/input-class";
import { insertDigitsOnly, stripNonDigits } from "@elmeragroup/fuse-core/dom/numeric-insert";
import { cn } from "@elmeragroup/fuse-core/styles/cn";
import { isThemeDevelopment } from "@elmeragroup/fuse-core/theme/validate-theme";

import { useEarlyInputRef } from "../../hooks/use-early-input-ref";
import { useMergedRefs } from "../../hooks/use-merged-refs";
import { definedProps } from "../../internal/defined-props";
import type { SkeletonPart } from "../../theme/tokens/skeleton-roles";

/**
 * Props for {@link InputControl}. They are the native input attributes, the native numeric `size`
 * included, and the digits-only filter.
 */
export type InputControlProps = Omit<ComponentProps<"input">, "type" | "autoComplete"> & {
  /** The `<input>`'s `type`, such as `"email"` or `"password"`. */
  type?: ComponentProps<"input">["type"];
  /** The `<input>`'s autofill hint, such as `"email"` or `"one-time-code"`. */
  autoComplete?: ComponentProps<"input">["autoComplete"];
  /**
   * Keeps digits only. The input strips every other character, typed, pasted or autofilled,
   * before `onChange` and Field validation read the value. It sets `inputMode="numeric"` when
   * `inputMode` is unset. Use it with a text-like type, since under `type="number"` it also
   * strips the sign and the decimal separator.
   *
   * `maxLength` counts digits when the browser sends a cancelable `beforeinput` on a type with a
   * selection API, which is `text`, `tel`, `search`, `url` or `password`. A pasted `912 34 567` then
   * fits `maxLength={8}` whole. Elsewhere the browser cuts the text to `maxLength` before the input
   * strips it. That happens under a type without a selection API, such as `email`, and for autofill
   * that sends no cancelable `beforeinput`. There a pasted `912 34 567` becomes `912345`. An
   * uncontrolled numeric input restores its `defaultValue` on a native form reset without calling
   * `onChange`.
   */
  filter?: "numeric";
};

/** Attaches {@link insertDigitsOnly} while the numeric filter is on. */
function listenForMixedInsertions(input: HTMLInputElement | null): (() => void) | undefined {
  if (!input) {
    return undefined;
  }
  input.addEventListener("beforeinput", insertDigitsOnly);
  return () => {
    input.removeEventListener("beforeinput", insertDigitsOnly);
  };
}

function warnIfNotNumeric(prop: "value" | "defaultValue", value: InputControlProps["value"]): void {
  if (!isThemeDevelopment()) {
    return;
  }
  if (value !== undefined && value !== "" && stripNonDigits(String(value)) !== String(value)) {
    console.warn(`Input: ${prop} is not a number`);
  }
}

/**
 * The package-private control of `Input`, with the numeric filter and the classes its caller passes.
 * `Input` passes `inputVariants`, a field box that writes its size, and `InputGroup.Input` passes
 * `inputClass` inside `InputGroup.Root`, whose size it reads, so the group's input never resets the
 * group's size to its own.
 */
export function InputControl({
  type,
  filter,
  inputMode,
  onChange,
  ref,
  ...props
}: InputControlProps): ReactElement {
  const isNumeric = filter === "numeric";
  const consumerRef = useMergedRefs(ref, isNumeric ? listenForMixedInsertions : null);
  const inputRef = useEarlyInputRef(consumerRef);

  useEffect(() => {
    if (!isNumeric) {
      return;
    }
    warnIfNotNumeric("defaultValue", props.defaultValue);
    warnIfNotNumeric("value", props.value);
  }, [isNumeric, props.defaultValue, props.value]);

  function handleChange(event: ChangeEvent<HTMLInputElement>): void {
    const next = event.currentTarget.value;
    const digits = stripNonDigits(next);
    if (digits !== next) {
      // Hand the digits back to the input before any reader sees the event, so an uncontrolled
      // input drops the rejected characters even when no `onChange` re-renders it, and Base UI's
      // own change handler, which runs after this one, validates the digits.
      event.currentTarget.value = digits;
    }
    onChange?.(event);
  }

  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      {...definedProps({
        ...props,
        ref: inputRef,
        inputMode: inputMode ?? (isNumeric ? "numeric" : undefined),
        onChange: isNumeric ? handleChange : onChange,
      })}
      data-skeleton-part={"input" satisfies SkeletonPart}
    />
  );
}

/** Props for {@link Input}. */
export type InputProps = Omit<InputControlProps, "size" | "aria-label"> & {
  /**
   * The control size, also written as `data-size`. `default` is the md control size, and `sm`
   * the sm one. It replaces the native numeric `size` attribute, so set the width with a class.
   */
  size?: "sm" | "default";
  /**
   * The input's name when no visible label names it. For a visible label, put the input in a
   * `Field.Root` with a `Field.Label` instead.
   */
  "aria-label"?: ComponentProps<"input">["aria-label"];
};

/** A single-line text input in a field box. */
export function Input({ className, size = "default", ...props }: InputProps): ReactElement {
  return <InputControl data-size={size} className={cn(inputVariants({ size }), className)} {...props} />;
}

InputControl.displayName = "InputControl";
Input.displayName = "Input";
