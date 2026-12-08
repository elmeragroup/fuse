/**
 * Fuse's Textarea for Effect UI: a multiline text input in Fuse's field box, built as the kit
 * builds its `Input`.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built on the consumer's `h.textarea` with the kit `Input`'s options.
 *   It returns a headless component that draws the textarea, as the kit draws its behavior. The
 *   value lives in the consumer's model and `onUpdate` reports each edit. React Fuse's Textarea is
 *   uncontrolled unless given `value`.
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
 *
 * **Decided differences from React Fuse**
 *
 * - It returns a component rather than the `<textarea>`, so native attributes go on `element`
 *   rather than on the result. Two textareas in one view each need their own `key`, as two kit
 *   components do. The kit's Input returns its builder and refuses an `input` handler of the
 *   consumer's; Fuse's Textarea keeps the consumer's handler beside `onUpdate`, as React Fuse's
 *   `onChange` runs beside the caller's.
 */
import type * as Html from "effect/ui/html/Html";

import { textareaVariants } from "@elmeragroup/fuse-core/components/textarea/textarea-class";

import { styled } from "./internal/styled";
import type { VoidTagBuilder } from "./internal/styled";
import { drawTextarea, makeTextareaOwner } from "./internal/textarea-owner";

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
 * Options for `Textarea`: the kit Input's options for a `<textarea>`, Fuse's `size`, and the `key`
 * of the textarea's owner.
 *
 * @template Msg - The message an edit sends.
 * @template R - The element's requirements.
 */
export type TextareaOptions<Msg, R> = {
  /**
   * The key of the textarea among its siblings, as a kit component's. Two textareas in one view each
   * need one. The key set on `element` when left out.
   */
  readonly key?: string | undefined;
  /**
   * The consumer's `h.textarea`, with its native attributes, such as `name`, and its own handlers
   * and mount, to stack a part on it, such as a Field's control. `h.textarea` when left out.
   */
  readonly element?: TextareaElement<Msg, R> | undefined;
  readonly props: TextareaProps;
  /** The message an edit sends, from the value the user left in the textarea. */
  readonly onUpdate?: ((event: { readonly value: string }) => NoInfer<Msg> | undefined) | undefined;
  /** The control size. `default` when left out. */
  readonly size?: TextareaSize | undefined;
};

/** The textarea's owner of Fuse's Textarea. */
const TextareaOwner = makeTextareaOwner("Textarea");

/**
 * Fuse's Textarea. It returns the textarea's owner, a headless component that draws `element`.
 * Put native attributes such as `name` on `element`.
 *
 * Like the kit's Input, it writes its state over the consumer's: the `value` property, `disabled`,
 * `aria-disabled` and `data-disabled`. Its `input` handler sits on a layer of its own, so an `input`
 * handler the consumer sets on `element` runs beside `onUpdate`. A disabled textarea sends nothing.
 *
 * @template Msg - The message an edit sends.
 * @template R - The element's requirements.
 * @param h - The consumer's view helper.
 * @param options - The value, `onUpdate`, `element`, `size` and `key`.
 * @returns The textarea's owner, which draws the `<textarea>`.
 */
export const Textarea = <Msg, R = never>(h: Html.H<Msg>, options: TextareaOptions<Msg, R>) => {
  const size = options.size ?? "default";
  return drawTextarea<Msg, R>(h, TextareaOwner, options, (base) =>
    styled(base.attrs({ "data-slot": "textarea", "data-size": size }), textareaVariants({ size }))
  );
};
