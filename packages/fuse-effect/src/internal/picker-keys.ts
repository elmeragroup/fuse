/**
 * The keys and presses React Fuse's pickers take on their field box and presets, which the kit's
 * parts do not: Alt+ArrowDown in the box opens the popup, a press on a preset applies it even while
 * it is checked, and Enter on a preset applies it instead of submitting the form around it.
 */
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";
import type * as View from "effect/ui/View";

/** Whether an input method composes the key. keyCode 229 marks one in browsers that omit `isComposing`. */
const isComposing = (event: KeyboardEvent): boolean => event.isComposing || event.keyCode === 229;

const OpenKeyArgs = Schema.Struct({ active: Schema.Boolean });

/**
 * Takes Alt+ArrowDown anywhere in the field box while the popup may open, in the capture phase, so
 * the kit's input, which handles its own keys, cannot keep it. React Aria's pickers take the same
 * shortcut.
 */
const TakeOpenKey = Mount.makeStream(
  "Fuse.PickerKeys.OpenKey",
  { args: OpenKeyArgs },
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (group: unknown, args, changes) => {
    if (!isHTMLElement(group)) return Stream.empty;
    let latest = args;
    const presses = Stream.callback<void>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const onKeyDown = (event: KeyboardEvent) => {
            if (!latest.active || event.defaultPrevented || isComposing(event)) return;
            if (!event.altKey || event.key !== "ArrowDown" || event.ctrlKey || event.metaKey) return;
            event.preventDefault();
            Queue.offerUnsafe(queue, undefined);
          };
          group.addEventListener("keydown", onKeyDown, { capture: true });
          return onKeyDown;
        }),
        (onKeyDown) => Effect.sync(() => group.removeEventListener("keydown", onKeyDown, { capture: true }))
      )
    );
    const follow = Stream.drain(
      Stream.tap(changes, (next) =>
        Effect.sync(() => {
          latest = next;
        })
      )
    );
    return Stream.merge(presses, follow);
  }
);

/**
 * Takes every press on a preset's radio. A radio's `change` fires only when it becomes checked, so a
 * press on the checked preset would send nothing. Its `click` fires for a pointer press, the label,
 * an arrow key that checks it, and Space on it while unchecked; Space on the checked one is taken
 * from its keydown. Enter on a radio would submit the form around it, so it is canceled and applies
 * the preset instead, as React Fuse's preset does.
 */
const TakePresetPress = Mount.makeStream(
  "Fuse.PickerKeys.PresetPress",
  {},
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- a part's decoration builder has no node type, so the mount narrows the host node itself
  (radio: unknown) => {
    if (!isHTMLElementNamed(radio, "input")) return Stream.empty;
    return Stream.callback<void>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const onClick = () => {
            if (!radio.disabled) Queue.offerUnsafe(queue, undefined);
          };
          const onKeyDown = (event: KeyboardEvent) => {
            if (isComposing(event)) return;
            // Space checks an unchecked radio through its `click`, but does nothing on a checked
            // one, so the checked preset takes it here.
            const pressed = event.key === "Enter" || (event.key === " " && radio.checked);
            if (!pressed) return;
            event.preventDefault();
            if (!event.repeat && !radio.disabled) Queue.offerUnsafe(queue, undefined);
          };
          radio.addEventListener("click", onClick);
          radio.addEventListener("keydown", onKeyDown);
          return { onClick, onKeyDown };
        }),
        ({ onClick, onKeyDown }) =>
          Effect.sync(() => {
            radio.removeEventListener("click", onClick);
            radio.removeEventListener("keydown", onKeyDown);
          })
      )
    );
  }
);

/** Whether the popup may open: it is closed and the picker takes input. */
export const PickerKeysProps = Schema.Struct({
  open: Schema.Boolean,
  disabled: Schema.Boolean,
  readOnly: Schema.Boolean,
});

const PickerKeysMessage = UiSchema.TaggedEnum({
  PressedOpenKey: {},
  /** A press on a preset, with the value it applies, or `null` for a preset that applies none. */
  PressedPreset: { value: Schema.NullOr(Schema.String) },
});

/**
 * What the guard emits: `RequestedOpen` for Alt+ArrowDown while the popup is closed and the picker
 * takes input, and `PressedPreset` with the preset's `value` for each press on it.
 */
export const PickerKeysEvents = UiSchema.TaggedEnum({
  RequestedOpen: {},
  PressedPreset: { value: Schema.String },
});

/**
 * The pickers' keys as a headless component, as the kit draws its own behavior. `group` takes
 * Alt+ArrowDown in the field box, and `preset` takes the presses on a preset's radio, keyed by the
 * `value` it reports. A preset given `null` takes its presses, Enter included, and reports none.
 * Each mount sits in a layer of its own, so a consumer's `onMount` on the same builder keeps its
 * slot.
 */
export const PickerKeys = Html.component({
  name: "FusePickerKeys",
  props: PickerKeysProps,
  model: Schema.Struct({}),
  message: PickerKeysMessage,
  events: PickerKeysEvents,
}).make({
  init: () => ({}),
  update: {
    PressedOpenKey: ($) =>
      $.props.open || $.props.disabled || $.props.readOnly
        ? $.model
        : $.emit(PickerKeysEvents.RequestedOpen()),
    PressedPreset: ($, { value }) =>
      value === null || $.props.disabled || $.props.readOnly
        ? $.model
        : $.emit(PickerKeysEvents.PressedPreset({ value })),
  },
  parts: (p) => {
    const { open, disabled, readOnly } = p.props;
    return {
      group: p.part((b) =>
        b.onMount(
          TakeOpenKey({ active: !open && !disabled && !readOnly }).pipe(
            Mount.map(() => PickerKeysMessage.PressedOpenKey())
          )
        )
      ),
      preset: p.part((b, value: string | null) =>
        b.onMount(TakePresetPress().pipe(Mount.map(() => PickerKeysMessage.PressedPreset({ value }))))
      ),
    };
  },
});

/**
 * A consumer's `onEmit`, as a component call takes it: one function for every event, or one
 * handler per tag.
 *
 * @template Events - The events.
 * @template Msg - The consumer's message.
 */
export type OnEmit<Events, Msg> =
  | ((events: Events) => Msg | undefined)
  | View.Child.EmitHandlers<Events, Msg>
  | undefined;
import { isHTMLElement, isHTMLElementNamed } from "@elmeragroup/fuse-core/dom/dom-node";
