"use client";

import { useInsertionEffect, useLayoutEffect, useReducer, useRef } from "react";
import type { RefObject } from "react";

type ResetControl = HTMLInputElement | HTMLTextAreaElement;

/** One mounted subscription. Its identity is the token a deferred task checks. */
type Subscriber = {
  /** Prepares the callback for a reset of `form`, or returns `null` when the control is not in it. */
  readonly match: (form: EventTarget | null) => (() => void) | null;
};

/** The subscribers of one root and the single capture listener that serves them. */
type RootPool = {
  readonly subscribers: Set<Subscriber>;
  readonly listener: (event: Event) => void;
};

const pools = new WeakMap<Node, RootPool>();

function createPool(): RootPool {
  const subscribers = new Set<Subscriber>();
  function listener(event: Event): void {
    // Match at dispatch time, as one listener per subscriber did: the snapshot leaves out a
    // subscriber added during this dispatch, just as a listener added then would not run.
    for (const subscriber of [...subscribers]) {
      const deliver = subscriber.match(event.target);
      if (!deliver) continue;
      // A task runs after native reset, including reset-button default actions. One task per
      // subscriber keeps each callback isolated as before: a throw, or the render a callback's
      // update flushes before the next task, cannot reach the other subscribers.
      setTimeout(() => {
        if (subscribers.has(subscriber) && !event.defaultPrevented) deliver();
      });
    }
  }
  return { subscribers, listener };
}

function subscribe(root: Node, subscriber: Subscriber): () => void {
  let pool = pools.get(root);
  if (!pool) {
    pool = createPool();
    pools.set(root, pool);
    root.addEventListener("reset", pool.listener, true);
  }
  pool.subscribers.add(subscriber);
  const owned = pool;
  return () => {
    owned.subscribers.delete(subscriber);
    if (owned.subscribers.size > 0) return;
    root.removeEventListener("reset", owned.listener, true);
    pools.delete(root);
  };
}

/**
 * Subscribes a control to native form reset. The hook is package-private, for uncontrolled field
 * composites and for a control whose DOM a reset empties under a controlled value, such as
 * FileUpload's posted files, or that holds an edit over one, such as DateInput's draft. It is
 * observable only through those composites, never as a public export. `onReset` receives the control
 * the form reset, and is `null` for a caller that does not own the reset. Each caller states the
 * ownership decision explicitly, so omitting the argument is a type error rather than a silent
 * opt-out. The hook keeps the latest callback in a ref and publishes it in an insertion effect, so a
 * suspended or discarded render cannot clear a committed subscription, and identity changes do not
 * resubscribe.
 *
 * The native `reset` event bubbles to the control's root with the form as its target. `reset` is
 * not composed, so a document listener never sees a control inside a shadow root. The hook
 * subscribes on `element.current.getRootNode()` instead, which is the document or the enclosing
 * shadow root. It resolves the root once, on the first commit. The document fallback covers a
 * control that attaches later in the light DOM. It does not cover a control that first appears
 * inside a shadow root after this effect has run.
 *
 * A control hidden by `Activity`, or by a Suspense fallback, stays in its form and in what the form
 * submits, so a reset reaches it too. Hiding runs layout cleanups and clears refs. The hook therefore
 * removes the subscription in an insertion effect's cleanup, which React runs on unmount and not on
 * hide, and reads the element from the layout cleanup, which React runs before it clears the ref.
 * A callback reads the control from its argument, because its own ref is empty while hidden. It may
 * write to an external store, whose subscriptions are off while hidden, so the hook also renders the
 * owner.
 *
 * React 19.0 and 19.1 skip that insertion cleanup when they remove a subtree that a Suspense fallback
 * hides. A control removed there keeps its subscription until the next reset of any form in the same
 * root. The hook then finds the control disconnected and unsubscribes. A control that its component
 * replaced while hidden subscribes again when it shows.
 *
 * Every checked control subscribes, as do the text fields, so a table with a checkbox per row holds
 * many subscriptions. They share one capture listener per root, added with the root's first
 * subscriber and removed with its last. That listener resolves each association at event time. A
 * callback runs when the resetting form is the control's `form` at that moment, so the hook follows a
 * control that moves between forms or changes its `form` attribute without a resubscribe, and
 * ignores a reset on any other form. The listener registers in the capture phase, so a form that
 * stops propagation during dispatch cannot hide its own reset.
 */
export function useFormReset<Control extends ResetControl>(
  element: RefObject<Control | null>,
  onReset: ((control: Control) => void) | null
): void {
  const onResetRef = useRef(onReset);
  useInsertionEffect(() => {
    onResetRef.current = onReset;
  });
  const ownsReset = onReset !== null;
  const [, renderHidden] = useReducer((count: number) => count + 1, 0);
  const hiddenControlRef = useRef<Control | null>(null);
  const unsubscribeRef = useRef<(() => void) | null>(null);

  useInsertionEffect(
    () => () => {
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
    },
    [element, ownsReset]
  );

  useLayoutEffect(() => {
    hiddenControlRef.current = null;
    if (ownsReset && !unsubscribeRef.current) {
      // Layout effects run after mount, so an attached control resolves its real root here;
      // the document fallback covers a ref that attaches later in the light DOM.
      const root = element.current?.getRootNode() ?? document;
      unsubscribeRef.current = subscribe(root, {
        match(form) {
          const control = element.current ?? hiddenControlRef.current;
          // React 19.0 and 19.1 skip insertion cleanups when they remove a hidden subtree.
          if (control && !element.current && !control.isConnected) {
            unsubscribeRef.current?.();
            unsubscribeRef.current = null;
            return null;
          }
          // `form` is null for a control in no form; a reset's target is always the form.
          if (!control || form !== control.form) return null;
          return () => {
            onResetRef.current?.(control);
            if (element.current === null) renderHidden();
          };
        },
      });
    }
    return () => {
      hiddenControlRef.current = element.current;
    };
  }, [element, ownsReset]);
}
