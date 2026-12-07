/**
 * Fuse's Textarea for Effect UI: a multiline text input in Fuse's field box, built as the kit
 * builds its `Input`.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built on the consumer's `h.textarea` in the shape of the kit's
 *   `Input`. It is a view function that returns the `<textarea>` builder. The value lives in the
 *   consumer's model and `onUpdate` reports each edit. React Fuse's Textarea is uncontrolled unless
 *   given `value`.
 * - Parts: `textarea`, with `data-size`, as React Fuse writes it, and `data-disabled` while
 *   disabled, as the kit's Input writes it. It adds no markup.
 * - Size: the field box grows with its text through `field-sizing: content` and is at least 64px
 *   tall, as in React Fuse.
 * - Forms: `name` and the other native attributes stay the consumer's. A disabled textarea is left
 *   out of its form's submission, as natively. A `readonly` one fires no `input` event, so it sends
 *   nothing.
 * - Field: pass `field.control(h.textarea)` as `element`, and the field names and describes it. A
 *   bare Textarea in a Field root gets no name, as in React Fuse.
 * - Focus: the browser's. Fuse's focus ring shows on keyboard focus, from the recipe.
 */

import { textareaVariants } from "@elmeragroup/fuse-core/components/textarea/textarea-class";

import { styled } from "./internal/styled";
import type { VoidTagBuilder } from "./internal/styled";

/** The control size: `default`, the md control size, or `sm`. */
export type TextareaSize = NonNullable<NonNullable<Parameters<typeof textareaVariants>[0]>["size"]>;

/**
 * The controlled value and disabled state for `Textarea`, as the kit's `InputProps` has them.
 *
 * - `value`: what the textarea shows. The consumer stores what `onUpdate` reports and passes it
 *   back.
 * - `disabled`: sets the native `disabled` attribute and `data-disabled`, so the textarea is
 *   skipped by Tab, sends nothing and is left out of its form's submission.
 */
export type TextareaProps = {
  readonly value: string;
  readonly disabled?: boolean | undefined;
};

/**
 * A `<textarea>` builder: what `Textarea` accepts as `element`, from the consumer's `h.textarea`,
 * and what it returns.
 *
 * @template Msg - The message the element's handlers send.
 * @template R - The element's requirements.
 */
export type TextareaElement<Msg, R = never> = VoidTagBuilder<Msg, R, "textarea">;

/**
 * Options for `Textarea`: the kit Input's options for a `<textarea>`, and Fuse's `size`.
 *
 * @template Msg - The message an edit sends.
 * @template R - The element's requirements.
 */
export type TextareaOptions<Msg, R> = {
  /** The consumer's `h.textarea`, to stack a part on it, such as a Field's control. `h.textarea` when left out. */
  readonly element?: TextareaElement<Msg, R> | undefined;
  readonly props: TextareaProps;
  /** The message an edit sends, from the value the user left in the textarea. */
  readonly onUpdate?: ((event: { readonly value: string }) => NoInfer<Msg> | undefined) | undefined;
  /** The control size. `default` when left out. */
  readonly size?: TextareaSize | undefined;
};

/**
 * Fuse's Textarea. It returns the `<textarea>` builder, so the consumer chains attributes such as
 * `name` on the result.
 *
 * Like the kit's Input, it writes its state in `forward`, when the element is built, so it wins
 * over the consumer's: the `value` property, `disabled`, `aria-disabled` and `data-disabled`. Given
 * `onUpdate`, an `input` handler of the consumer's own throws at render. A disabled textarea sets
 * no handler.
 *
 * @template Msg - The message an edit sends.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - The value, `onUpdate`, `element` and `size`.
 * @returns The `<textarea>` builder.
 */
export const Textarea = <Msg, R = never>(
  h: { readonly textarea: TextareaElement<Msg> },
  options: TextareaOptions<Msg, R>
): TextareaElement<Msg, R> => {
  const { size = "default", element, props, onUpdate } = options;
  const base: TextareaElement<Msg, R> = element ?? h.textarea;
  const disabled = props.disabled === true;
  return styled(
    base.attrs({ "data-slot": "textarea", "data-size": size }),
    textareaVariants({ size })
  ).forward((node) => {
    // By `onUpdate` alone, not by the state, as the kit's Input checks: a disabled textarea sets
    // no handler now, but the clash would only show once it was enabled.
    if (onUpdate !== undefined && node.handlers.input !== undefined) {
      throw new Error(
        "Textarea: the element already handles input, which onUpdate would replace. Send the message from onUpdate"
      );
    }
    const textarea = node
      .value(props.value)
      .attrs({ "aria-disabled": undefined, "data-disabled": disabled ? "" : undefined })
      .disabled(disabled);
    return !disabled && onUpdate !== undefined
      ? textarea.on("input", ({ value }) => onUpdate({ value }))
      : textarea;
  });
};
