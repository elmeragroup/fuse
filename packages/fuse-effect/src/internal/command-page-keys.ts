import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";

import { StopRepeatedEnter } from "./enter-repeat-guard";

/** Whether nothing in the input's document has focus, as after the focused element was removed. */
const focusLost = (input: HTMLElement): boolean => {
  const active = input.ownerDocument.activeElement;
  return active === null || active === input.ownerDocument.body;
};

/**
 * Moves focus to the input in two cases where React Fuse's newly mounted page input takes it. When
 * the top page changes while focus is outside the input, as after `back` takes the page that held
 * the focused button away. And when the input mounts inside a dialog while nothing has focus, as
 * when an opening that interrupts the close mounts a palette keyed by the opening, which removes
 * the old input that had focus. Typing and the rows keep focus in the input, and an inline palette
 * that mounts with the page leaves focus alone.
 */
const TrackInputFocus = Mount.make(
  "Fuse.CommandTrackInputFocus",
  { args: { top: Schema.String } },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (input: unknown, initial, changes) => {
    if (!isHTMLElement(input)) return Effect.succeed(Component.noop);
    if (focusLost(input) && input.closest('[role="dialog"]') !== null) input.focus();
    let seen = initial.top;
    return Stream.runForEach(changes, ({ top }) =>
      Effect.sync(() => {
        if (top === seen) return;
        seen = top;
        if (input.ownerDocument.activeElement !== input) input.focus();
      })
    ).pipe(Effect.as(Component.noop));
  }
);

const CommandPageKeysMessage = UiSchema.TaggedEnum({ PressedBackspace: {}, PressedBack: {} });

/** What `CommandPageKeys` emits: `Popped` asks for the page below the top one. */
export const CommandPageKeysEvents = UiSchema.TaggedEnum({ Popped: {} });

/**
 * The page keys of a palette's input, as a headless part, so its handler and mount sit in a layer
 * of their own beside the kit's and the consumer's. Backspace in the empty input on a page above
 * the first emits `Popped`, unless an input method is composing text, a modifier is held or the key
 * repeats, since a held Backspace may have just cleared the text, and the
 * input takes focus as `TrackInputFocus` says. A click on `back` also emits `Popped`, so the
 * palette asks for the page below only when an event arrives. `heldEnter`, on the same input, drops
 * the repeats of a held Enter. It is a part of its own because a layer takes one mount.
 */
export const CommandPageKeys = Html.component({
  name: "FuseCommandPageKeys",
  props: Schema.Struct({ canGoBack: Schema.Boolean, queryEmpty: Schema.Boolean, top: Schema.String }),
  model: Schema.Struct({}),
  message: CommandPageKeysMessage,
  events: CommandPageKeysEvents,
  restore: false,
}).make({
  init: () => ({}),
  update: {
    PressedBackspace: ($) => $.emit(CommandPageKeysEvents.Popped()),
    PressedBack: ($) => $.emit(CommandPageKeysEvents.Popped()),
  },
  parts: (p) => {
    const { canGoBack, queryEmpty, top } = p.props;
    return {
      input: p.part("input", (b) =>
        b
          .on(
            "keydown",
            ({ alt, composing, ctrl, key, meta, repeat, shift }) =>
              key === "Backspace" &&
              !repeat &&
              canGoBack &&
              queryEmpty &&
              !composing &&
              !alt &&
              !ctrl &&
              !meta &&
              !shift
                ? CommandPageKeysMessage.PressedBackspace()
                : undefined,
            { preventDefault: true }
          )
          .onMount(TrackInputFocus({ top }))
      ),
      heldEnter: p.part("input", (b) => b.onMount(StopRepeatedEnter())),
      back: p.part("button", (b) => b.on("click", CommandPageKeysMessage.PressedBack())),
    };
  },
});
import { isHTMLElement } from "@elmeragroup/fuse-core/dom/dom-node";
