import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import * as Mount from "effect/ui/Mount";

import {
  isHTMLElement,
  isHTMLElementNamed,
  isKeyboardEvent,
  isShadowRoot,
} from "@elmeragroup/fuse-core/dom/dom-node";
import { guardImplicitSubmit } from "@elmeragroup/fuse-core/dom/implicit-submit";

import { listenerMount, mountPart } from "./element-mount";
import { treeOf } from "./tab-stops";

/** Whether the keydown is an auto-repeat of a held Enter. */
const isRepeatedEnter = (event: KeyboardEvent): boolean => event.key === "Enter" && event.repeat;

/** Cancels the default action of an auto-repeated Enter, so a held key cannot press a button. */
const cancelRepeatedEnter = (event: KeyboardEvent): void => {
  if (isRepeatedEnter(event)) event.preventDefault();
};

/**
 * Listens in the capture phase on the element while it is in the page, so a control inside that
 * handles the keydown itself cannot skip the guard. A submit button also guards implicit clicks.
 */
// A part's decoration builder has no element type, so the mount takes any node and guards only an
// HTML element, which a popup or a button always is in a browser host. A stream mount holds its own
// scope, so an element outside a component, such as ConfirmButton's, takes it without a Scope.
export const GuardRepeatedEnter = Mount.makeStream(
  "Fuse.AlertDialog.GuardRepeatedEnter",
  {},
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (root: unknown) =>
    isHTMLElement(root)
      ? Stream.callback<never>(() =>
          Effect.acquireRelease(
            Effect.sync(() => {
              root.addEventListener("keydown", cancelRepeatedEnter, true);
              return guardImplicitSubmit(root);
            }),
            (stop) =>
              Effect.sync(() => {
                stop?.();
                root.removeEventListener("keydown", cancelRepeatedEnter, true);
              })
          )
        )
      : Stream.empty
);

/**
 * The guard against a held Enter as a headless part, as the kit draws its own behavior. The Enter
 * that submits a form often opens a confirmation while the key is still down, and focus moves to
 * one of its buttons. A native button activates on each auto-repeat keydown, so the held key would
 * answer the confirmation. `root` cancels the default of each repeat inside the element it marks,
 * and a fresh press still activates. Its mount sits in a layer of its own, so a consumer's or the
 * kit's `onMount` on the same builder keeps its slot and both run.
 */
export const EnterRepeatGuard = mountPart("FuseEnterRepeatGuard", GuardRepeatedEnter);

/**
 * Cancels the keydowns of a focused kit input that `matches` names and stops them before the kit's
 * handlers run, because the kit acts on a canceled keydown too. The host calls those handlers from
 * a capture listener on the app's container, so this one listens above it: on the document, or on
 * the host of the shadow root the input is in, because that shadow root can be the container
 * itself. No handler in the app gets the keydown.
 */
const stopKeys = (input: HTMLElement, matches: (event: KeyboardEvent) => boolean) => {
  const tree = treeOf(input);
  const root = isShadowRoot(tree) ? tree.host : tree;
  const stop = (event: Event) => {
    // On a shadow root's host the event's target is the host, so read which element has focus.
    if (tree.activeElement !== input || !isKeyboardEvent(event, input) || !matches(event)) return;
    event.preventDefault();
    event.stopPropagation();
  };
  root.addEventListener("keydown", stop, true);
  return () => {
    root.removeEventListener("keydown", stop, true);
  };
};

/**
 * The guard for a kit input that picks its highlighted row on Enter. It stops each repeat of a held
 * Enter, so the key picks only the row its first press chose.
 */
export const StopRepeatedEnter = listenerMount("Fuse.StopRepeatedEnter", (input) =>
  stopKeys(input, isRepeatedEnter)
);

const StopRepeatedBackspace = listenerMount("Fuse.StopRepeatedBackspace", (input) =>
  stopKeys(
    input,
    (event) =>
      event.key === "Backspace" && event.repeat && isHTMLElementNamed(input, "input") && input.value === ""
  )
);

/**
 * The guard for the kit's chips input as a headless part, as the kit draws its own behavior. The
 * kit removes a chip on every Backspace in the empty input. `root`, on that input, stops the
 * repeats, so a Backspace held to clear the text removes no chip.
 */
export const BackspaceRepeatGuard = mountPart("FuseBackspaceRepeatGuard", StopRepeatedBackspace);
