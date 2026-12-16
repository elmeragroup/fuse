/**
 * Fuse's TextareaField for Effect UI: a labeled multiline text field with an optional character
 * counter, Fuse's FieldFrame around Fuse's Textarea, as React Fuse's TextareaField draws its
 * FieldFrame around its Textarea.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built on the kit's `Field` through Fuse's FieldFrame and on Fuse's
 *   Textarea, which is built as the kit builds its `Input`. The value lives in the consumer's
 *   model: `props.value` is what the textarea shows, and `onUpdate` reports each edit. It returns
 *   the field's Fuse Field.
 * - Parts: the frame's `field` root with its `field-label`, `field-description` and `field-error`,
 *   as React Fuse draws them, and the `textarea`. `maxLength` writes the native `maxlength` and
 *   shows a `current/max` counter at the end of the label row, `0/0` included, from the same
 *   `textareaFieldVariants` slots. Without `label` and `maxLength` the row is left out.
 * - Counter: both renderers count UTF-16 code units and format both numbers in the nearest
 *   `LocaleProvider`'s locale or `"en-US"` without a provider.
 * - Frame: `label` names the textarea, `description` and the shown error describe it. `invalid`
 *   marks the textarea `aria-invalid` and shows `errorMessage`. A required field that is invalid and
 *   empty shows `requiredMessage`, else the locale's message for a missing value. A disabled
 *   `FieldSet` around the field disables the textarea. Without `label`, name the textarea with an
 *   `aria-label` on `element`.
 * - Forms: `name`, `rows`, `autocomplete` and the other native attributes go on `element`, the
 *   consumer's `h.textarea`, with its classes, which React Fuse takes as `textareaClassName`.
 *   `required` writes the native attribute. A disabled textarea is left out of its form's
 *   submission.
 * - Focus: the textarea is the one tab stop, and a click on the label focuses it.
 *
 * **Decided differences from React Fuse**
 *
 * - The value is controlled: no `defaultValue` and no `onChange`. `onUpdate` stands for
 *   `onChange`. The counter counts `props.value`, so a native form reset leaves the value and the
 *   count as the model holds them; React Fuse's uncontrolled field recounts after a reset and after
 *   hydration, which a controlled field never needs.
 * - No `ref`: the kit's views hold no element references.
 * - `errorMessage` shows only while `invalid` is set, as Fuse's FieldFrame records.
 * - An enabled, empty field with `invalid` and `props.required` set and no `errorMessage` shows
 *   `requiredMessage` or the locale's missing-value message at once. React Fuse shows the message
 *   only after Base UI validates the field, such as on submit or blur.
 * - The counter is one text node, `3/10`, where React Fuse's JSX writes three.
 * - The textarea keeps Textarea's `textarea` slot. React Fuse renders its Textarea through
 *   Field.Control, whose `field-control` slot replaces it.
 */
import type * as Html from "effect/ui/html/Html";

import { textareaFieldVariants } from "@elmeragroup/fuse-core/components/textarea-field/textarea-field-variants";
import { numberFormat } from "@elmeragroup/fuse-core/internal/intl-cache";

import { FieldFrame } from "./internal/field-frame";
import type { FieldFrameOptions } from "./internal/field-frame";
import { DEFAULT_LOCALE, makeLocaleReader } from "./internal/locale-reader";
import { Textarea } from "./textarea";
import type { TextareaElement, TextareaSize } from "./textarea";

const slots = textareaFieldVariants();
const LocaleReader = makeLocaleReader("TextareaField");

/**
 * The controlled value and the textarea's state for `TextareaField`.
 *
 * - `value`: what the textarea shows. The consumer stores what `onUpdate` reports and passes it
 *   back.
 * - `disabled`: disables the field and the textarea.
 * - `required`: the textarea is required, and an invalid, empty field shows the missing value's
 *   message.
 */
export type TextareaFieldProps = {
  readonly value: string;
  readonly disabled?: boolean | undefined;
  readonly required?: boolean | undefined;
};

/**
 * Options for `TextareaField`: the labeled frame's options, the textarea's props and builder, and
 * Fuse's counter and layout options.
 *
 * @template Msg - The message an edit sends.
 * @template R - The textarea's requirements.
 */
export type TextareaFieldOptions<Msg, R = never> = Omit<FieldFrameOptions<Msg>, "pending" | "success"> & {
  /** The field's key. Give two textarea fields in one view their own. */
  readonly key?: string | undefined;
  readonly props: TextareaFieldProps;
  /** The message an edit sends, from the value the user left in the textarea. */
  readonly onUpdate?: ((event: { readonly value: string }) => NoInfer<Msg> | undefined) | undefined;
  /**
   * The consumer's `h.textarea`, carrying `name`, `rows`, its classes and the other native
   * attributes. `h.textarea` when left out.
   */
  readonly element?: TextareaElement<Msg, R> | undefined;
  /**
   * The textarea's limit in UTF-16 code units, as in native `maxlength`. The label row ends with
   * a `current/max` counter, even for `0`. Both numbers use the nearest `LocaleProvider`'s locale
   * or `"en-US"` without a provider.
   */
  readonly maxLength?: number | undefined;
  /**
   * Whether the field is invalid: the textarea is marked `aria-invalid`, takes the invalid look,
   * and the error shows.
   */
  readonly invalid?: boolean | undefined;
  /** The textarea's id, which the label points at. Generated when left out. */
  readonly id?: string | undefined;
  /** The textarea's control size. `default` when left out. */
  readonly size?: TextareaSize | undefined;
  /** Extra classes for the field's root. */
  readonly className?: string | undefined;
};

/**
 * Fuse's TextareaField: Fuse's Textarea in Fuse's FieldFrame, with the counter in the label row. It
 * returns the field's Fuse Field.
 *
 * @template Msg - The message an edit sends.
 * @template R - The textarea's requirements.
 * @param h - The consumer's view helper.
 * @param options - The frame's options, the value, `onUpdate`, the textarea's builder and `maxLength`.
 * @returns The kit field around the textarea.
 */
export const TextareaField = <Msg, R = never>(h: Html.H<Msg>, options: TextareaFieldOptions<Msg, R>) => {
  const {
    key,
    props,
    onUpdate,
    element,
    maxLength,
    invalid = false,
    id,
    size = "default",
    className,
    label,
    labelHidden,
    description,
    errorMessage,
    requiredMessage,
  } = options;
  return FieldFrame<Msg, R, "label">(h, {
    key,
    heading: "label",
    options: { label, labelHidden, description, errorMessage, requiredMessage },
    state: {
      id,
      invalid: invalid ? true : undefined,
      disabled: props.disabled,
      filled: props.value !== "",
      required: props.required,
    },
    status:
      maxLength === undefined
        ? undefined
        : LocaleReader(h, {
            view: (reader) => {
              const numbers = numberFormat(reader.locale ?? DEFAULT_LOCALE);
              return h.span
                .class(slots.counter())
                .children(`${numbers.format(props.value.length)}/${numbers.format(maxLength)}`);
            },
          }),
    className,
    classNames: { labelRow: slots.labelRow() },
    view: (frame) => {
      const base: TextareaElement<Msg, R> = element ?? h.textarea;
      // An attribute written as `undefined` is left off the element.
      const states = {
        maxlength: maxLength === undefined ? undefined : String(maxLength),
        required: props.required === true ? "" : undefined,
      };
      return frame.draw(
        Textarea<Msg, R>(h, {
          element: frame.control(base.attrs(states)),
          props: { value: props.value, disabled: frame.disabled },
          onUpdate,
          size,
        })
      );
    },
  });
};
