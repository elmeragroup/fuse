/**
 * Fuse's TextField for Effect UI: a labeled single-line text field, Fuse's FieldFrame around Fuse's
 * Input, as React Fuse's TextField draws its FieldFrame around its Input.
 *
 * **Compatibility with React Fuse**
 *
 * - Kit shape: no kit module, built on the kit's `Field` through Fuse's FieldFrame and on the kit's
 *   `Input` through Fuse's Input. The value lives in the consumer's model: `props.value` is what
 *   the input shows, and `onUpdate` reports each edit, as the kit's Input does. It returns the
 *   field's Fuse Field.
 * - Parts: the frame's `field` root with its `field-label`, `field-description` and `field-error`,
 *   and the `input` inside a positioning wrapper, with the trailing `icon` beside it, as React
 *   Fuse draws them, from the same `textFieldVariants` slots.
 * - Variants: `card` lays the label, a large borderless input and the description beside it in a
 *   card, and `inline` hides the input's border and fill until hover, focus or an invalid field.
 *   The root carries `data-variant`, as in React Fuse.
 * - Frame: `label` names the input, `description` and the shown error describe it, and `pending`
 *   and `success` show the spinner and the check at the end of the label row. `invalid` marks the
 *   input `aria-invalid` and shows `errorMessage`. A required field that is invalid and empty shows
 *   `requiredMessage`, else the locale's message for a missing value. A disabled `FieldSet` around
 *   the field disables the input. Without `label`, name the input with an `aria-label` on
 *   `element`.
 * - Filter: `filter: "numeric"` keeps digits only and writes `inputmode="numeric"` unless
 *   `element` has an `inputmode`, as React Fuse's does. `maxlength` counts the digits of an
 *   insertion that mixes digits with other characters, so a pasted `912 34 567` fits
 *   `maxlength="8"` as `91234567`: fuse-core's insertion rule, which React Fuse's Input runs too,
 *   takes the input's cancelable `beforeinput` in a layer of its own, so a mount on `element` keeps
 *   its slot. Under `type="email"`, and for autofill that sends no cancelable `beforeinput`, the
 *   browser cuts the text to `maxlength` first, as in React Fuse.
 * - Forms: `name`, `type`, `placeholder`, `autocomplete` and the other native attributes go on
 *   `element`, the consumer's `h.input`. `readOnly` and `required` write the native attributes; a
 *   read-only input keeps its focus and fires no `input` event. A disabled input is left out of
 *   its form's submission.
 * - Focus: the input is the one tab stop, and a click on the label focuses it.
 *
 * **Decided differences from React Fuse**
 *
 * - The value is controlled: no `defaultValue` and no `onChange`. `onUpdate` stands for
 *   `onChange`. A native form reset leaves the value as the model holds it, as React Fuse's
 *   controlled field keeps its own.
 * - No `ref`: the kit's views hold no element references.
 * - `errorMessage` shows only while `invalid` is set, and no `Form` error reaches the field by
 *   `name`, as Fuse's FieldFrame records.
 * - An enabled, empty field with `invalid` and `props.required` set and no `errorMessage` shows
 *   `requiredMessage` or the locale's missing-value message at once. React Fuse shows the message
 *   only after Base UI validates the field, such as on submit or blur.
 */
import type * as Html from "effect/ui/html/Html";
import type { InputElement } from "effect/ui/kit";
import type * as View from "effect/ui/View";

import { textFieldVariants } from "@elmeragroup/fuse-core/components/text-field/text-field-variants";
import { cn } from "@elmeragroup/fuse-core/styles/cn";

import { Input } from "./input";
import type { InputSize } from "./input";
import { FieldFrame } from "./internal/field-frame";
import type { FieldFrameOptions } from "./internal/field-frame";
import { makeNumericFilter, stripNonDigits } from "./internal/numeric-filter";

/** The numeric filter's owner of TextField. */
const TextFieldFilter = makeNumericFilter("TextField");

/** The look: a card around the field, or an input that shows its box on hover and focus only. */
export type TextFieldVariant = "card" | "inline";

/**
 * The controlled value and the input's state for `TextField`, the kit Input's props and the
 * native `readOnly` and `required`.
 *
 * - `value`: what the input shows. The consumer stores what `onUpdate` reports and passes it back.
 * - `disabled`: disables the field and the input.
 * - `readOnly`: the input keeps focus and takes no edits, with the muted read-only fill.
 * - `required`: the input is required, and an invalid, empty field shows the missing value's message.
 */
export type TextFieldProps = {
  readonly value: string;
  readonly disabled?: boolean | undefined;
  readonly readOnly?: boolean | undefined;
  readonly required?: boolean | undefined;
};

/**
 * Options for `TextField`: the labeled frame's options, the input's props and builder, and Fuse's
 * layout options.
 *
 * @template Msg - The message an edit sends.
 * @template R - The input's requirements.
 */
export type TextFieldOptions<Msg, R = never> = FieldFrameOptions<Msg> & {
  /** The field's key. Give two text fields in one view their own. */
  readonly key?: string | undefined;
  readonly props: TextFieldProps;
  /** The message an edit sends, from the value the user left in the input. */
  readonly onUpdate?: ((event: { readonly value: string }) => NoInfer<Msg> | undefined) | undefined;
  /**
   * The consumer's `h.input`, carrying `name`, `type`, `placeholder` and the other native
   * attributes. `h.input` when left out.
   */
  readonly element?: InputElement<Msg, R> | undefined;
  /**
   * Whether the field is invalid: the input is marked `aria-invalid`, takes the invalid look, and
   * the error shows.
   */
  readonly invalid?: boolean | undefined;
  /** The input's id, which the label points at. Generated when left out. */
  readonly id?: string | undefined;
  /** The look. A plain Input under its label when left out. */
  readonly variant?: TextFieldVariant | undefined;
  /** The input's control size. `default` when left out. */
  readonly size?: InputSize | undefined;
  /**
   * Keeps digits only: `onUpdate` reports the edit without any other character, so the model, and
   * the input it controls, holds digits. It writes `inputmode="numeric"` unless `element` has an
   * `inputmode`. Use it with a text-like type.
   */
  readonly filter?: "numeric" | undefined;
  /** An icon at the input's end. Mark it `aria-hidden` when it only decorates. */
  readonly icon?: View.Input<Msg> | undefined;
  /** Whether the whole field and the input are hidden. */
  readonly hidden?: boolean | undefined;
  /** Extra classes for the field's root. */
  readonly className?: string | undefined;
};

/**
 * Fuse's TextField: Fuse's Input in Fuse's FieldFrame. It returns the field's Fuse Field.
 *
 * @template Msg - The message an edit sends.
 * @template R - The input's requirements.
 * @param h - The consumer's view helper.
 * @param options - The frame's options, the value, `onUpdate`, the input's builder and the layout.
 * @returns The kit field around the input.
 */
export const TextField = <Msg, R = never>(h: Html.H<Msg>, options: TextFieldOptions<Msg, R>) => {
  const {
    key,
    props,
    onUpdate,
    element,
    invalid = false,
    id,
    variant,
    size = "default",
    icon,
    filter,
    hidden = false,
    className,
  } = options;
  const hasIcon = icon !== undefined && icon !== null && icon !== false;
  const slots = textFieldVariants({ variant, hidden, isIconActive: hasIcon });
  return FieldFrame<Msg, R, "label">(h, {
    key,
    heading: "label",
    options,
    state: {
      id,
      invalid: invalid ? true : undefined,
      disabled: props.disabled,
      filled: props.value !== "",
      required: props.required,
    },
    variant,
    className: cn(slots.base(), className),
    classNames: {
      label: slots.label() || undefined,
      content: slots.container(),
      description: slots.description() || undefined,
    },
    descriptionBeside: variant === "card",
    view: (frame) => {
      const base: InputElement<Msg, R> = element ?? h.input;
      // The variant's field box classes join the input's own ahead of the consumer's, and Fuse's
      // Input merges its recipe ahead of them all, as React Fuse passes them as the Input's
      // `className`: fieldGroup's default would override the recipe's w-full.
      const numeric = filter === "numeric";
      // An attribute written as `undefined` is left off the element.
      const states = {
        inputmode:
          numeric && base.elementAttrs.inputmode === undefined ? "numeric" : base.elementAttrs.inputmode,
        readonly: props.readOnly === true ? "" : undefined,
        required: props.required === true ? "" : undefined,
        hidden: hidden ? "" : undefined,
      };
      const control = frame.control(
        base
          .attr(
            "class",
            cn(slots.input(), variant === undefined ? null : slots.fieldGroup(), base.elementAttrs.class)
          )
          .attrs(states)
      );
      const box = (input: InputElement<Msg, R>) =>
        h.div.class(slots.inputContainer()).children(
          Input<Msg, R>(h, {
            element: input,
            props: { value: props.value, disabled: frame.disabled },
            onUpdate:
              numeric && onUpdate !== undefined
                ? ({ value }) => onUpdate({ value: stripNonDigits(value) })
                : onUpdate,
            size,
          }),
          hasIcon ? h.div.class(slots.iconContainer()).children(icon) : null
        );
      return frame.draw(
        numeric
          ? TextFieldFilter(h, { props: { numeric }, view: (rule) => box(rule.input(control)) })
          : box(control)
      );
    },
  });
};
