"use client";

import { useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";

/**
 * Hands a text field that keeps its value in state a value that something else wrote into its input
 * before the field's first commit ended, such as a form library's ref. The hook is package-private.
 * The first re-render, which Base UI's Field registration triggers in the same commit, would write
 * the field's own value over it. The hook reads the input once, in the first commit's layout effect,
 * before that re-render. A value that differs from the shown one goes to `adopt` as an edit, so a
 * controlled parent can accept or reject it like any other. When the two are equal, the hook proposes
 * nothing. StrictMode's repeated mount effects keep the ref, so the hook proposes the value once.
 *
 * Text typed or autofilled before hydration does not reach this hook. `useEarlyInputRef`, on the
 * input itself, enters it after the commit.
 *
 * @param input - The field's input.
 * @param shownValue - The value the field renders into the input.
 * @param adopt - Receives the written value, or `null` while the field takes no edits, such as a
 *   disabled or read-only field.
 */
export function useRefWrittenValue(
  input: RefObject<HTMLInputElement | null>,
  shownValue: string,
  adopt: ((value: string) => void) | null
): void {
  const checkedRef = useRef(false);
  useLayoutEffect(() => {
    if (checkedRef.current) return;
    checkedRef.current = true;
    const element = input.current;
    if (element && adopt && element.value !== shownValue) {
      adopt(element.value);
    }
  });
}
