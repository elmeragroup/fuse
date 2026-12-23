"use client";

import { useReducer, useRef } from "react";
import type { Ref, RefCallback } from "react";

import { useEarlyCheckedRef } from "./use-early-checked-ref";
import { useFormReset } from "./use-form-reset";
import { useMergedRefs } from "./use-merged-refs";

/**
 * The ref of a Base UI checked control's hidden input. It keeps a choice made before hydration, as
 * {@link useEarlyCheckedRef} describes, and syncs the input with native form reset. The hook is
 * package-private, for Checkbox, CheckboxCard, Switch, RadioGroupItem and RadioIconButton. Base UI
 * 1.9.0 renders a hidden input whose `checked` React writes from the control's state on each render, but
 * it does not observe native form reset. A native reset, which React also runs after a form action,
 * puts that input back to its mount-time state while the control keeps showing its current state,
 * so the next submit sends what is not on screen.
 *
 * The hook re-renders the control after each reset of its form, and React writes the shown state
 * back into the same hidden input. Every control subscribes, controlled or not. A group member reads
 * its state from the group, so it needs no group wiring. The selection stays as it is, so an
 * uncontrolled control does not return to its default. Nothing remounts and no value
 * changes, so focus, validity and `Form` errors stay. Returns `inputRef` merged with the hidden input
 * ref the subscription reads.
 */
export function useCheckedInputRef(
  inputRef: Ref<HTMLInputElement> | undefined
): RefCallback<HTMLInputElement> | null {
  const hiddenInput = useRef<HTMLInputElement>(null);
  const [, rerender] = useReducer((count: number) => count + 1, 0);
  useFormReset(hiddenInput, rerender);
  return useMergedRefs(useEarlyCheckedRef(inputRef), hiddenInput);
}
