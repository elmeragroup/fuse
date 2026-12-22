"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";

import type { CountryCode } from "libphonenumber-js/core";

import type {
  PhoneEdit,
  PhoneSelection,
} from "@elmeragroup/fuse-core/components/phone-number-field/phone-caret";
import { createCountryAnnouncer } from "@elmeragroup/fuse-core/components/phone-number-field/phone-country-notices";
import * as PhoneEditor from "@elmeragroup/fuse-core/components/phone-number-field/phone-editor";
import type {
  PhoneEditorProps,
  PhoneEditorState,
  PhoneEditorView,
} from "@elmeragroup/fuse-core/components/phone-number-field/phone-editor";
import type { PhoneNumberCountry } from "@elmeragroup/fuse-core/components/phone-number-field/phone-engine";
import { hasFocus } from "@elmeragroup/fuse-core/dom/active-element";

import { useRenderAdjustedState } from "../../../hooks/use-render-adjusted-state";

/** The editor's props, the field's two callbacks and the number input it restores the caret in. */
export type UsePhoneNumberFieldStateOptions = PhoneEditorProps & {
  /**
   * Called with an output value that differs from the value the parent holds: a user proposal's,
   * or one a `countryCode` change steered, such as a pick that clears the digits.
   */
  onChange?: (value: string) => void;
  /**
   * Called with the countries the notice contract in `phone-country-notices.ts` announces. A
   * proposal that moves the country calls it before `onChange`.
   */
  onCountryChange?: (country: PhoneNumberCountry) => void;
  /** The number input, whose caret an edit's proposal puts back. */
  inputRef: RefObject<HTMLInputElement | null>;
};

/** What the field renders, and the handlers that propose changes to it. */
export type UsePhoneNumberFieldStateReturn = Pick<
  PhoneEditorView,
  "displayValue" | "outputValue" | "country" | "countries"
> & {
  /** Proposes a change to the input's text, read from the input after the browser applied it. */
  edit: (change: PhoneEdit) => void;
  /** Proposes pasted text in place of the number. */
  paste: (text: string) => void;
  /** Proposes a picked country. */
  selectCountry: (code: CountryCode | undefined) => void;
  /**
   * The native form-reset handler, which restores `defaultValue`, or clears the digits in the
   * visible country without one. It is `null` when the parent controls `value`.
   */
  onReset: (() => void) | null;
};

/**
 * The React adapter for the phone editor. It holds the editor's state, folds props in during
 * render, sends `onChange` and `onCountryChange`, and puts an edit's caret back.
 */
export function usePhoneNumberFieldState({
  onChange,
  onCountryChange,
  inputRef,
  ...props
}: UsePhoneNumberFieldStateOptions): UsePhoneNumberFieldStateReturn {
  const [stored, setState] = useRenderAdjustedState(() => PhoneEditor.create(props));

  // Props are folded in during render so external replacement is visible in the same
  // pass, including server rendering. The store catches up on commit.
  const state = PhoneEditor.reconcile(stored, props);
  if (state !== stored) setState(state);
  const { displayValue, outputValue, country, countries, selection } = PhoneEditor.view(state);

  // `onCountryChange` hears what the notice contract in `phone-country-notices.ts` announces.
  const [countryAnnouncer] = useState(() => createCountryAnnouncer(PhoneEditor.observeCountry(state)));
  useEffect(() => {
    const committed = countryAnnouncer.commit(PhoneEditor.observeCountry(state));
    if (committed) onCountryChange?.(committed);
  });

  // `onChange` hears a user proposal's output from `publish`, and an output a props change
  // proposed, as a `countryCode` change that clears the digits, from the commit. The editor gives
  // each such steered notice an identity, so it reaches `onChange` once, however many commits
  // see it. A parent can change its value inside `onCountryChange`, committing synchronously
  // before the proposal's `onChange` runs; an output it then holds tells it nothing. The ref
  // follows the committed `value`, which `flushSync` commits, layout effects included, before
  // it returns.
  const heldValue = useRef(props.value);
  useLayoutEffect(() => {
    heldValue.current = props.value;
  });
  const tell = (value: string) => {
    if (heldValue.current !== undefined && value === heldValue.current) return;
    onChange?.(value);
  };
  // A notice reaches `onChange` in the form `steeredNotice` gives for the commit that delivers it.
  // Only a notice calls it, and a notice exists only where a visible field would have called
  // `onChange` for the same props, so a format change alone calls nothing on reveal. The effect
  // marks a notice handled in the first commit that reads it, even when its output is `null`, so a
  // later commit cannot send it again in another form.
  const [handledNotices] = useState(() => new WeakSet<PhoneEditor.ValueNotice>());
  const steered = PhoneEditor.steeredNotice(state);
  useEffect(() => {
    if (!steered || handledNotices.has(steered.notice)) return;
    handledNotices.add(steered.notice);
    if (steered.output !== null) tell(steered.output);
  });

  // An edit whose display the editor rewrites, as formatOnType does, would leave the caret at
  // the end once React assigns the value. The commit after the edit puts back the caret the
  // edit's proposal carries, if the parent's first answer shows the proposed display, whatever
  // value it stores. Any other answer drops the caret. The editor keeps one caret per edit, as
  // one `selection` object, while the field shows its display, and drops it for good
  // otherwise; a new edit makes a new object even when it proposes the display already shown.
  // Dependencies alone cannot make this run once per edit, since React runs layout effects
  // again, unchanged, when a Suspense or Activity boundary reveals the field. So the effect
  // remembers the object it handled, which can only be the latest, and no later commit puts
  // the caret back.
  const handledSelection = useRef<PhoneSelection | null>(null);
  useLayoutEffect(() => {
    if (!selection || selection === handledSelection.current) {
      return;
    }
    handledSelection.current = selection;
    const input = inputRef.current;
    if (!input || input.value !== displayValue || !hasFocus(input)) {
      return;
    }
    input.setSelectionRange(selection.start, selection.end, selection.direction ?? undefined);
  }, [selection, displayValue, inputRef]);

  // The state updates even when the proposal has no notice, so a proposal that keeps the output
  // still re-formats the display and puts its caret back.
  // The notices take the proposal in before any callback runs: a parent that commits
  // synchronously inside one, through `flushSync`, would otherwise move them past it and the
  // proposal's country would be lost as out of date. `onCountryChange` then runs before
  // `onChange`, so a parent that takes the country at once reads the value in it, rather than
  // in the old country, where a later change of `countryCode` would clear it.
  const publish = (next: PhoneEditorState) => {
    if (next === state) return;
    setState(next);
    const published = countryAnnouncer.publish(PhoneEditor.observeCountry(next));
    if (published) onCountryChange?.(published);
    const proposed = PhoneEditor.proposedValue(next);
    if (proposed !== null) tell(proposed);
  };

  return {
    displayValue,
    outputValue,
    country,
    countries,
    edit: (change) => publish(PhoneEditor.edit(state, change)),
    paste: (text) => publish(PhoneEditor.paste(state, text)),
    selectCountry: (code) => publish(PhoneEditor.selectCountry(state, code)),
    // Reset only when this hook owns the value. A parent-owned `value` is the parent's
    // to keep; a reset handler on this side would fight it.
    onReset: props.value === undefined ? () => setState(PhoneEditor.reset) : null,
  };
}
