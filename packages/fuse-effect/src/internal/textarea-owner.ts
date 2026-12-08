import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as UiSchema from "effect/ui/UiSchema";

import { ownerKey } from "./styled";
import type { VoidTagBuilder } from "./styled";

const TextareaMessage = UiSchema.TaggedEnum({ Edited: { value: Schema.String } });

/** What the textarea reports: `Updated`, with the value the user left in it. */
export const TextareaEvents = UiSchema.TaggedEnum({ Updated: { value: Schema.String } });

/**
 * The textarea's value, its disabled state, and whether the consumer takes its edits, which an
 * `onUpdate` means.
 */
const TextareaOwnerProps = Schema.Struct({
  value: Schema.String,
  disabled: Schema.Boolean,
  reportsEdits: Schema.Boolean,
});

/**
 * Makes the textarea's owner for one public component, such as Fuse's Textarea or InputGroup's
 * Textarea: a headless component, built as the kit builds its `Input` and drawn on a layer of its
 * own. Its `textarea` part writes the `value` property, `disabled`, `data-disabled` and no
 * `aria-disabled` over the consumer's, and, while the textarea is enabled and the consumer takes its
 * edits, an `input` handler whose edit it emits as `Updated`. The handler sits beside the consumer's
 * own, so an `input` handler set on the element runs as well. Each component makes its own at
 * module scope, so the two drawn side by side are told apart by their names.
 *
 * @param name - The public component's name, such as `"Textarea"`.
 * @returns The owner.
 */
export const makeTextareaOwner = (name: string) =>
  Html.component({
    name: `Fuse${name}`,
    props: TextareaOwnerProps,
    model: Schema.Struct({}),
    message: TextareaMessage,
    events: TextareaEvents,
  }).make({
    init: () => ({}),
    update: { Edited: ($, { value }) => $.emit(TextareaEvents.Updated({ value })) },
    parts: (p) => {
      const { value, disabled, reportsEdits } = p.props;
      return {
        textarea: p.part("textarea", (b) => {
          const textarea = b
            .value(value)
            .attrs({ "aria-disabled": undefined, "data-disabled": disabled ? "" : undefined })
            .disabled(disabled);
          return !disabled && reportsEdits
            ? textarea.on("input", ({ value: edited }) => TextareaMessage.Edited({ value: edited }))
            : textarea;
        }),
      };
    },
  });

/** A textarea's owner, which `makeTextareaOwner` makes. */
type TextareaOwner = ReturnType<typeof makeTextareaOwner>;

/**
 * What `drawTextarea` takes from Textarea's or `InputGroup.Textarea`'s options.
 *
 * @template Msg - The message an edit sends.
 * @template R - The element's requirements.
 */
type TextareaDrawOptions<Msg, R> = {
  /** The key of the textarea's owner among its siblings. The key set on `element` when left out. */
  readonly key?: string | undefined;
  /** The consumer's `h.textarea`. `h.textarea` when left out. */
  readonly element?: VoidTagBuilder<Msg, R, "textarea"> | undefined;
  /** The textarea's value and disabled state. */
  readonly props: { readonly value: string; readonly disabled?: boolean | undefined };
  /** The message an edit sends, from the value the user left in the textarea. */
  readonly onUpdate?: ((event: { readonly value: string }) => Msg | undefined) | undefined;
};

/**
 * Draws a `<textarea>` under a textarea owner, for `Textarea` and `InputGroup.Textarea`. The owner
 * takes `key`, else the key set on `element`, and the value and disabled state as props. The
 * owner's `Updated` event sends `onUpdate`'s message. The owner's `textarea` part goes on the
 * builder after `decorate` styles it.
 *
 * @template Msg - The message an edit sends.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param owner - The component's own textarea owner.
 * @param options - The key, the element, the value and `onUpdate`.
 * @param decorate - Styles `element`, or `h.textarea` when `element` is left out.
 * @returns The textarea's owner, which draws the `<textarea>`.
 */
export const drawTextarea = <Msg, R>(
  h: Html.H<Msg>,
  owner: TextareaOwner,
  options: TextareaDrawOptions<Msg, R>,
  decorate: (element: VoidTagBuilder<Msg, R, "textarea">) => VoidTagBuilder<Msg, R, "textarea">
) => {
  const { key, element, props, onUpdate } = options;
  const base: VoidTagBuilder<Msg, R, "textarea"> = element ?? h.textarea;
  return owner<Msg, R>(h, {
    key: ownerKey(key, element),
    props: { value: props.value, disabled: props.disabled === true, reportsEdits: onUpdate !== undefined },
    onEmit: { Updated: ({ value }) => onUpdate?.({ value }) },
    view: (drawn) => drawn.textarea(decorate(base)),
  });
};
