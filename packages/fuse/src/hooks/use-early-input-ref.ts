"use client";

import { useState } from "react";
import type { Ref, RefCallback } from "react";

import { hasFocus } from "@elmeragroup/fuse-core/dom/active-element";
import { isHTMLElementNamed } from "@elmeragroup/fuse-core/dom/dom-node";
import { isTextEntry } from "@elmeragroup/fuse-core/dom/text-entry";

import { useClientMount } from "./use-client-mount";
import { useMergedRefs } from "./use-merged-refs";

type TextControl = HTMLInputElement | HTMLTextAreaElement;

/** The text a control shows, with its caret or selection. */
type ShownText = {
  readonly text: string;
  readonly start: number | null;
  readonly end: number | null;
  readonly direction: TextControl["selectionDirection"];
};

/** The two refs around the consumer's: one reads the early text and one enters it. */
type EarlyInput = {
  readonly read: (element: Element | null) => void;
  readonly enter: (element: Element | null) => void;
};

/** Text read from server-rendered textareas before React wrote over it. */
const earlyTextareas = new WeakMap<TextControl, ShownText>();

function isTextControl(element: Element | null): element is TextControl {
  return (
    (isHTMLElementNamed(element, "input") || isHTMLElementNamed(element, "textarea")) && isTextEntry(element)
  );
}

function readShown(control: TextControl): ShownText {
  return {
    text: control.value,
    start: control.selectionStart,
    end: control.selectionEnd,
    direction: control.selectionDirection,
  };
}

/** Enters `early` into the control as the user's edit. */
function replayEdit(control: TextControl, early: ShownText): void {
  // React ignores an `input` event unless the value differs from the last one it saw. It sees a
  // write to the element's own `value` property, and not one through the prototype's setter.
  Reflect.set(Object.getPrototypeOf(control), "value", early.text, control);
  // Types such as `email` have no selection. Elsewhere, Safari moves focus to the selected control.
  if (early.start !== null && hasFocus(control)) {
    control.setSelectionRange(early.start, early.end, early.direction ?? undefined);
  }
  control.dispatchEvent(new Event("input", { bubbles: true }));
}

/** The refs of one hydrating control. They act once, on the first attach. */
function createEarlyInput(): EarlyInput {
  let isEntered = false;
  let hydrated: string | null = null;
  return {
    read(element) {
      if (isTextControl(element)) {
        hydrated ??= element.value;
      }
    },
    enter(element) {
      if (isEntered || !isTextControl(element)) {
        return;
      }
      isEntered = true;
      const early = earlyTextareas.get(element) ?? readShown(element);
      // `Field.Control` and the `Textarea` it renders both attach the ref. Only the first enters it.
      earlyTextareas.delete(element);
      if (
        // A consumer's ref wrote a value of its own.
        element.value !== hydrated ||
        early.text === element.defaultValue ||
        element.readOnly ||
        // A disabled `Toolbar.Input` stays focusable, so it is not natively disabled.
        element.matches(":disabled, [data-disabled]")
      ) {
        return;
      }
      element.value = element.defaultValue;
      // The browser may clean a value, as a textarea does with its line breaks.
      const rendered = element.value;
      if (rendered === early.text) {
        return;
      }
      queueMicrotask(() => {
        if (element.isConnected && element.value === rendered) {
          replayEdit(element, early);
        }
      });
    },
  };
}

/**
 * The ref of a text control that keeps the value typed or autofilled into its server-rendered element
 * before hydration. The hook is package-private. That text survives hydration in the DOM, but the
 * state behind the control starts from its own initial value. The first re-render, which Base UI's
 * Field registration triggers in the same commit, would write that value over it.
 *
 * The hook reads the text as React attaches, before that re-render, and compares it with
 * `defaultValue`, which React has just set to the value it rendered. For a different text, it puts
 * the rendered value back, so the Field registers that one as the initial value. After the commit it
 * enters the text again with an `input` event, which takes the same path as typing. `onChange` fires
 * once, a controlled parent can accept or reject the text, and the Field sees an edit.
 *
 * Only a hydrating control is read. On a client mount the hook leaves the element alone, whatever a
 * consumer's ref writes into it, as a form library does with a saved value. While hydrating, the
 * consumer's ref runs between the read and the write. It sees the early text, and a value it writes
 * wins. A textarea with a non-empty initial value also needs {@link useEarlyTextareaValue}, because
 * React has written over its text by then.
 *
 * @param ref - The consumer's ref.
 * @returns The ref to attach.
 */
export function useEarlyInputRef<T extends Element>(ref: Ref<T> | undefined): RefCallback<T> | null {
  const isClientMount = useClientMount();
  const [early] = useState(() => (isClientMount ? null : createEarlyInput()));
  return useMergedRefs(useMergedRefs(early?.read, ref), early?.enter);
}

/**
 * Keeps the text typed into a server-rendered textarea for {@link useEarlyInputRef}. The hook is
 * package-private. While hydrating, React writes a textarea's non-empty initial value into the
 * element before any ref or effect runs, so the hook reads the element while the component above it
 * renders.
 *
 * @param id - The textarea's id, or `undefined` when it has none.
 */
export function useEarlyTextareaValue(id: string | undefined): void {
  const isClientMount = useClientMount();
  useState(() => {
    // The server has no document.
    const isHydrating = !isClientMount && "document" in globalThis;
    const element = isHydrating && id !== undefined ? document.getElementById(id) : null;
    if (isHTMLElementNamed(element, "textarea") && element.value !== element.defaultValue) {
      earlyTextareas.set(element, readShown(element));
    }
  });
}
