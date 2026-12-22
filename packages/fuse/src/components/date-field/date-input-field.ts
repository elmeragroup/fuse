"use client";

// A date input as a Base UI Field control. Base UI's slot controls (OTPField, Select) work this way:
// the first editable segment registers as the control a Form focuses, its `getValue` is the ISO
// text, and a visually hidden text input carries the name, the value and the validity. The input
// installs its own message for an incomplete, out-of-range or unavailable value on that input with
// `setCustomValidity`, which Base UI's validation reads as the native error on blur, on submit and
// after a change, so it shows in `Field.Error` and blocks a submit. An empty required input installs
// none: the hidden input is `required`, so the browser reports `valueMissing`, which `Field.Error`
// words as it words any other required field, in the locale or as the Field's `requiredMessage`.
// Base UI counts a lone `valueMissing` only once a change or an explicit check marks the Field for
// it, so an edited blur runs the Field's registered `validate` action, the check behind
// `actionsRef.validate`, even when the edit left the value empty. That check leaves the Field's
// `dirty` state to the committed value, and works when the host controls `dirty`. A draft can change
// the input's own message without changing the value, so Base UI checks nothing. Once the Field
// shows a failure of the input's own, the hook publishes the hidden input's new failure itself, and
// clears one that a changed rule ended. It skips the Field's `validate`, which keeps the timing its
// validation mode gives it. Outside any Field, Base UI's default context is a shared object of
// no-ops whose ref no input may take, so the hook leaves it alone and keeps the shown error itself.

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { RefObject } from "react";

import { DEFAULT_VALIDITY_STATE } from "@base-ui/react/internals/field-constants";
import { useRegisterFieldControl } from "@base-ui/react/internals/field-register-control";
import { useFieldRootContext } from "@base-ui/react/internals/field-root-context";
import { useFormContext } from "@base-ui/react/internals/form-context";
import { useLabelableContext } from "@base-ui/react/internals/labelable-provider";
import { NOOP } from "@base-ui/react/internals/noop";
import { useValueChanged } from "@base-ui/react/internals/useValueChanged";

import type { DateInputValidationError } from "./date-input-validation";

/** What a Field publishes about its validity. */
type FieldValidityData = ReturnType<typeof useFieldRootContext>["validityData"];

/**
 * The hidden input's failure as Base UI publishes a native verdict, with its message as the error.
 *
 * @param input - The hidden input, invalid with its message installed.
 * @returns The validity fields of the Field's data.
 */
function nativeValidity(input: HTMLInputElement): Pick<FieldValidityData, "state" | "error" | "errors"> {
  const { validity } = input;
  const error = input.validationMessage;
  return {
    state: {
      badInput: validity.badInput,
      customError: validity.customError,
      patternMismatch: validity.patternMismatch,
      rangeOverflow: validity.rangeOverflow,
      rangeUnderflow: validity.rangeUnderflow,
      stepMismatch: validity.stepMismatch,
      tooLong: validity.tooLong,
      tooShort: validity.tooShort,
      typeMismatch: validity.typeMismatch,
      valid: validity.valid,
      valueMissing: validity.valueMissing,
    },
    error,
    errors: [error],
  };
}

/**
 * Whether the Field's own validation published the input's own failure: a native one, such as a
 * missing value, or the message the input installed. The `invalid` prop and a Form error do not
 * count, and nor does an error from the Field's `validate`.
 *
 * @param data - The Field's published validity.
 * @param ownMessage - The message the input had installed.
 * @returns Whether `data` shows the input's own failure.
 */
function showsOwnFailure(data: FieldValidityData, ownMessage: string): boolean {
  return (
    data.state.valid === false &&
    (!data.state.customError || (ownMessage !== "" && data.error === ownMessage))
  );
}

/** The validity fields of a Field with no verdict: what a failure that no longer holds leaves. */
const NO_VERDICT: Pick<FieldValidityData, "state" | "error" | "errors"> = {
  state: DEFAULT_VALIDITY_STATE,
  error: "",
  errors: [],
};

/** What the Field integration reads from the input. */
export type DateInputFieldOptions = {
  /** The input's own `name`; a surrounding Field's wins. */
  readonly name: string | undefined;
  /** The input's own `disabled`; a surrounding Field's adds to it. */
  readonly disabled: boolean;
  /** The input's own `invalid`. */
  readonly invalid: boolean;
  /** The committed value's ISO text, `""` when empty. */
  readonly iso: string;
  /** The input's current error. */
  readonly error: DateInputValidationError | null;
  /**
   * The custom validity text the hidden input carries: the message for an incomplete, out-of-range
   * or unavailable value, or `""` when valid or when a required value is missing.
   */
  readonly message: string;
  /** The first editable segment, read when a Form or the hidden input focuses it. */
  readonly firstSegment: RefObject<HTMLElement | null>;
};

/** The Field integration's answers and actions. */
export type DateInputField = {
  /** The name the ISO value submits under. */
  readonly name: string | undefined;
  /** Whether the input is disabled, by itself or by its Field. */
  readonly disabled: boolean;
  /** Whether the input shows as invalid. */
  readonly invalid: boolean;
  /** The id of the Field's label, which names the group and every segment. */
  readonly labelId: string | undefined;
  /** The ids of the Field's description and error. */
  readonly describedBy: string | undefined;
  /** The hidden input's id, which the Field's label points at. */
  readonly hiddenInputId: string;
  /** The hidden input's ref, which the form-reset subscription reads too. */
  readonly hiddenInput: RefObject<HTMLInputElement | null>;
  /** Focus entered or left the input. */
  readonly setFocused: (focused: boolean) => void;
  /** Focus left the input; `edited` commits its validation once the commit has rendered. */
  readonly blurred: (edited: boolean) => void;
  /**
   * What the input shows changed without a change of value, such as a dropped draft: a shown
   * error, or the Field's invalid state, is checked again once that change has rendered.
   */
  readonly revalidate: () => void;
  /**
   * Resets the Field for a native form reset. The shown error and the Field's validity start over.
   * The reset's own change of value, in the commit that renders it, does not validate again, whether
   * the change is the input's own or a parent's set in the same task; see `date-input-reset.ts`.
   */
  readonly reset: () => void;
};

/**
 * Registers a date input with its Field and Form, and keeps its validity on the hidden input.
 *
 * @param options - What the integration reads.
 * @param fallbackId - An id for the hidden input outside a Field.
 * @returns The answers and actions.
 */
export function useDateInputField(options: DateInputFieldOptions, fallbackId: string): DateInputField {
  const { iso, error, message, firstSegment } = options;
  const field = useFieldRootContext();
  const labelable = useLabelableContext();
  const { clearErrors, formRef } = useFormContext();
  const inField = field.setValidityData !== NOOP;
  const disabled = options.disabled || field.disabled === true;
  const name = field.name ?? options.name;
  const hiddenInputId = labelable.controlId ?? `${fallbackId}-input`;
  const hiddenInput = useRef<HTMLInputElement>(null);
  const [shownError, setShownError] = useState<DateInputValidationError | null>(null);
  const { validation, setFilled, setDirty, setTouched, setFocused, setValidityData, validityData } = field;
  const fieldValid = field.state.valid;

  // Base UI validates the hidden input as the Field's own; the ref is Base UI's to read.
  useLayoutEffect(() => {
    if (!inField) {
      return undefined;
    }
    const { inputRef } = validation;
    const node = hiddenInput.current;
    inputRef.current = node;
    return () => {
      if (inputRef.current === node) {
        inputRef.current = null;
      }
    };
  }, [inField, validation]);

  // Registers the first segment as the control, with the ISO text as its value.
  const getValue = useCallback(() => hiddenInput.current?.value ?? "", []);
  useRegisterFieldControl(firstSegment, hiddenInputId, iso, getValue, !disabled, name);

  // The message is installed before any validation reads it.
  useLayoutEffect(() => {
    hiddenInput.current?.setCustomValidity(message);
  }, [message]);
  useLayoutEffect(() => {
    setFilled(iso !== "");
  }, [iso, setFilled]);

  // A changed value: a Form error under the name clears, and a shown error follows the value, as a
  // Field revalidates after a change. A reset's own change does not revalidate: after a failed
  // submit Base UI validates every change, which would flag a reset to an invalid value, such as
  // an empty required one, as soon as `reset` cleared it.
  const resetting = useRef(false);
  // Whether a changed rule made the value valid while the input showed its failure.
  const withdrawn = useRef(false);
  const initialValue = field.validityData.initialValue;
  useValueChanged(iso, () => {
    clearErrors(name);
    withdrawn.current = false;
    if (resetting.current) {
      validation.change(iso, true);
      return;
    }
    setDirty(iso !== initialValue);
    // A host that controls `dirty` keeps `setDirty` from marking the Field, so a clear that leaves a
    // required value missing runs the registered check an edited blur runs, when changes validate.
    // That check is the change's only validation. A disabled input registers none.
    const missingCheck =
      field.shouldValidateOnChange() && hiddenInput.current?.validity.valueMissing === true
        ? formRef.current.fields.get(hiddenInputId)?.validate
        : undefined;
    if (missingCheck === undefined) {
      validation.change(iso);
    } else {
      missingCheck();
    }
    setShownError((shown) => (shown === null ? null : error));
  });
  // A reset counts only in the commit that renders it.
  useLayoutEffect(() => {
    resetting.current = false;
  });

  // Blur commits validation once the blur's own commit has rendered and installed its message.
  const [validationRequest, setValidationRequest] = useState(0);
  const handledRequest = useRef(0);
  // Whether the pending request comes from an edited blur, which also checks a missing value.
  const checkMissing = useRef(false);

  // A draft that starts, ends or changes the input's own error changes its message but no value. A
  // shown error of the input's own then follows the message at once. Left to the blur of a click
  // elsewhere, a longer or shorter message could move the clicked control between press and
  // release. A change of value or a pending blur validates in this commit instead. A typed draft
  // that leaves the input valid changes nothing yet: the Field's `validate` may still reject the
  // value, so the verdict waits for the next blur, change or submit. A draft a new granularity or
  // hour cycle drops validates through `revalidate`.
  //
  // A changed bound, `isDateUnavailable` or `required` changes the error without a draft. When it
  // leaves the input valid, the shown failure no longer holds and goes at once, since the user may
  // never return to this input. The Field is then unvalidated, and its own `validate` waits for the
  // next blur, change or submit. A bound the user types passes through values between, such as day
  // 1 on the way to day 12, so the failure shows again if a rule brings it back before that.
  const refreshed = useRef({ iso, error, message });
  useLayoutEffect(() => {
    const before = refreshed.current;
    refreshed.current = { iso, error, message };
    if (
      (before.error === error && before.message === message) ||
      before.iso !== iso ||
      handledRequest.current !== validationRequest
    ) {
      return;
    }
    const input = hiddenInput.current;
    if (input === null) {
      return;
    }
    const { valid } = input.validity;
    if (valid && before.error === "incomplete") {
      return;
    }
    const returns =
      withdrawn.current && before.error === null && error !== "incomplete" && fieldValid !== true;
    if (valid) {
      withdrawn.current = shownError !== null || showsOwnFailure(validityData, before.message);
    }
    setShownError((shown) => (shown === null && !returns ? null : error));
    if (!inField || (!valid && !input.willValidate)) {
      return;
    }
    const next = valid ? NO_VERDICT : nativeValidity(input);
    setValidityData((data) =>
      (returns && data.state.valid === null) || showsOwnFailure(data, before.message)
        ? { ...data, ...next }
        : data
    );
  }, [
    iso,
    error,
    message,
    validationRequest,
    inField,
    setValidityData,
    shownError,
    validityData,
    fieldValid,
  ]);

  useLayoutEffect(() => {
    if (handledRequest.current === validationRequest) {
      return;
    }
    handledRequest.current = validationRequest;
    withdrawn.current = false;
    setShownError(error);
    // The registered action validates the value this render registered, which is `iso`. A disabled
    // input registers none.
    const check = checkMissing.current ? formRef.current.fields.get(hiddenInputId)?.validate : undefined;
    checkMissing.current = false;
    if (check === undefined) {
      void validation.commit(iso);
    } else {
      check();
    }
  }, [validationRequest, error, iso, validation, formRef, hiddenInputId]);

  const blurred = useCallback(
    (edited: boolean) => {
      setFocused(false);
      setTouched(true);
      if (edited) {
        checkMissing.current = true;
        setValidationRequest((request) => request + 1);
      }
    },
    [setFocused, setTouched]
  );

  const errorShown = shownError !== null || field.state.valid === false;
  const revalidate = useCallback(() => {
    if (errorShown) {
      setValidationRequest((request) => request + 1);
    }
  }, [errorShown]);

  const reset = useCallback(() => {
    resetting.current = true;
    withdrawn.current = false;
    setShownError(null);
    setDirty(false);
    setTouched(false);
    // The reset cancels a validation still pending, such as an async `validate` that a blur started,
    // so it cannot publish its verdict over the reset. Base UI reads no value when it cancels.
    validation.change(getValue(), true);
    // A reset value may equal the value before it, so no change revalidates the Field: its shown
    // validity starts over, as a native control's does.
    setValidityData((data) => ({ ...data, ...NO_VERDICT }));
    // A Field's `validate` error on the hidden input outlives the reset that hides it and would
    // block a native submit. The reset therefore restores the input's current validity message
    // immediately, unvalidated. The commit that renders the reset value applies its updated
    // message.
    hiddenInput.current?.setCustomValidity(message);
  }, [setDirty, setTouched, validation, getValue, setValidityData, message]);

  const invalid =
    options.invalid || field.invalid === true || field.state.valid === false || shownError !== null;
  const describedBy = labelable.getDescriptionProps({})["aria-describedby"];

  return useMemo(
    (): DateInputField => ({
      name,
      disabled,
      invalid,
      labelId: labelable.labelId,
      describedBy,
      hiddenInputId,
      hiddenInput,
      setFocused,
      blurred,
      revalidate,
      reset,
    }),
    [
      name,
      disabled,
      invalid,
      labelable.labelId,
      describedBy,
      hiddenInputId,
      setFocused,
      blurred,
      revalidate,
      reset,
    ]
  );
}
