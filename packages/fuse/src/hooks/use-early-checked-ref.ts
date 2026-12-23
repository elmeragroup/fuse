"use client";

import { useState } from "react";
import type { Ref, RefCallback } from "react";

import { useClientMount } from "./use-client-mount";
import { useMergedRefs } from "./use-merged-refs";

type InputRefs = {
  readonly read: (input: HTMLInputElement | null) => void;
  readonly enter: (input: HTMLInputElement | null) => void;
};

/** The two refs around the consumer's: one reads the early choice and one enters it, once. */
function createEarlyChoice(): InputRefs {
  let isEntered = false;
  let hydrated: boolean | null = null;
  return {
    read(input) {
      hydrated ??= input?.checked ?? null;
    },
    enter(input) {
      if (isEntered || !input) {
        return;
      }
      isEntered = true;
      const rendered = input.defaultChecked;
      if (
        // A consumer's ref wrote a state of its own.
        input.checked !== hydrated ||
        input.checked === rendered ||
        // An unchecked radio lost its place to the one the user picked, which reports the change.
        // Radios without a name do not uncheck each other, so they do not tell which one that is.
        (input.type === "radio" && (!input.checked || input.name === "")) ||
        input.disabled
      ) {
        return;
      }
      // Later, because writing one radio's state changes the others, which React has yet to attach.
      queueMicrotask(() => {
        input.checked = rendered;
        // Later again, so every input shows its rendered state before the first click. A click on a
        // group's parent box may then make this choice, and a second click would take it back.
        queueMicrotask(() => {
          if (input.isConnected && input.checked === rendered) {
            input.click();
          }
        });
      });
    },
  };
}

/**
 * The ref of a checked control's hidden input that keeps a choice made on the server-rendered page
 * before hydration. The hook is package-private. A click on the label then changes the native input,
 * and React keeps that state while it attaches. The control's own state starts from what the server
 * rendered, and its first re-render would write that over the input.
 *
 * The hook reads the input as React attaches and compares it with `defaultChecked`, which React has
 * just set to the state it rendered. For a different state, it puts the rendered one back after the
 * commit and clicks the input, as Base UI does for a click on the box. The click takes the same path
 * as one after hydration, so the change handler runs once and a controlled parent can reject it.
 *
 * Only a hydrating control is read. The consumer's ref runs between the read and the click, and a
 * state it writes wins. Two choices are lost: a click on a box with no label around it, which changes
 * nothing before hydration, and a pick in a radio group without a `name`.
 *
 * @param ref - The consumer's ref.
 * @returns The ref to attach.
 */
export function useEarlyCheckedRef(
  ref: Ref<HTMLInputElement> | undefined
): RefCallback<HTMLInputElement> | null {
  const isClientMount = useClientMount();
  const [early] = useState(() => (isClientMount ? null : createEarlyChoice()));
  return useMergedRefs(useMergedRefs(early?.read, ref), early?.enter);
}
